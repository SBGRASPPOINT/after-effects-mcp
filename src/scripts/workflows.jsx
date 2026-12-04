// AE 26.3 workflow handlers. ES3 syntax only. Loaded into the installed bridge at build time.
function workflowComp(args) {
    for (var i = 1; i <= app.project.numItems; i++) {
        var item = app.project.item(i);
        if (item instanceof CompItem && item.id === args.compId) return item;
    }
    throw new Error('Composition ID not found; inspect the project first');
}
function workflowLayer(comp, args) {
    for (var i = 1; i <= comp.numLayers; i++) if (comp.layer(i).id === args.layerId) return comp.layer(i);
    throw new Error('Layer ID not found');
}
function workflowProperty(layer, propertyPath) {
    var prop = layer;
    for (var i = 0; i < propertyPath.length; i++) {
        var segment = propertyPath[i];
        if (typeof segment === 'number') prop = prop.property(segment);
        else {
            // Only internal match names are accepted, never localized or ambiguous display names.
            var candidate = prop.property(segment);
            if (!candidate || candidate.matchName !== segment) throw new Error('Use a match name or 1-based index: ' + segment);
            var matches = 0;
            for (var j = 1; j <= prop.numProperties; j++) if (prop.property(j).matchName === segment) matches++;
            if (matches > 1) throw new Error('Ambiguous match name; use inspected index: ' + segment);
            prop = candidate;
        }
        if (!prop) throw new Error('Property path not found at ' + segment);
    }
    return prop;
}
function workflowInspect(args) {
    var comp = workflowComp(args);
    if (!args.layerId) {
        var layers = [];
        for (var i = 1; i <= comp.numLayers; i++) layers.push({id: comp.layer(i).id, name: comp.layer(i).name, index: i});
        return {compId: comp.id, layers: layers, renderer: comp.renderer, renderers: comp.renderers};
    }
    var layer = workflowLayer(comp, args);
    var group = args.propertyPath && args.propertyPath.length ? workflowProperty(layer, args.propertyPath) : layer;
    if (group.propertyType === PropertyType.PROPERTY) {
        var keys = [];
        for (var ki = 1; ki <= group.numKeys; ki++) keys.push({index: ki, time: group.keyTime(ki), value: group.keyValue(ki), inInterpolation: String(group.keyInInterpolationType(ki)), outInterpolation: String(group.keyOutInterpolationType(ki))});
        return {layerId: layer.id, matchName: group.matchName, value: group.value, numKeys: group.numKeys, keys: keys, expression: group.canSetExpression ? group.expression : null, expressionError: group.canSetExpression ? group.expressionError : null};
    }
    var properties = [];
    for (var j = 1; j <= group.numProperties; j++) {
        var p = group.property(j);
        var entry = {name: p.name, matchName: p.matchName, index: j, propertyType: String(p.propertyType)};
        if (p.propertyType === PropertyType.PROPERTY) {
            entry.numKeys = p.numKeys;
            entry.canSetExpression = p.canSetExpression;
            try { entry.value = p.value; } catch (_) {}
        }
        properties.push(entry);
    }
    return {layerId: layer.id, properties: properties};
}
function workflowTypography(args) {
    var comp = workflowComp(args);
    var layer = args.layerId ? workflowLayer(comp, args) : comp.layers.addText(args.text || 'Title');
    if (!(layer instanceof TextLayer)) throw new Error('Target is not a text layer');
    var prop = layer.property('ADBE Text Properties').property('ADBE Text Document');
    if (prop.numKeys) throw new Error('Source Text is animated; refusing to overwrite keyframes');
    var doc = prop.value;
    if (args.text !== undefined) doc.text = args.text;
    if (args.font !== undefined) doc.font = args.font;
    if (args.fontSize !== undefined) doc.fontSize = args.fontSize;
    if (args.fillColor !== undefined) { doc.applyFill = true; doc.fillColor = args.fillColor; }
    prop.setValue(doc);
    return {layerId: layer.id, name: layer.name, requestedFont: args.font, actualFont: prop.value.font, text: prop.value.text};
}
function workflowAnimate(args) {
    var prop = workflowProperty(workflowLayer(workflowComp(args), args), args.propertyPath);
    if (!prop.canVaryOverTime) throw new Error('Property cannot be animated');
    // Validate the complete batch before creating any keyframes.
    var prepared = [], seenTimes = {};
    for (var k = 0; k < args.keyframes.length; k++) {
        var input = args.keyframes[k];
        if (seenTimes[String(input.time)]) throw new Error('Duplicate keyframe time');
        seenTimes[String(input.time)] = true;
        var dimensions = prop.value instanceof Array ? prop.value.length : 0;
        if (dimensions && (!(input.value instanceof Array) || input.value.length !== dimensions)) throw new Error('Keyframe value dimensions mismatch');
        if (!dimensions && typeof input.value !== typeof prop.value) throw new Error('Keyframe value type mismatch');
        var incoming = coreInterpolation(input.inInterpolation || input.interpolation || 'linear');
        var outgoing = coreInterpolation(input.outInterpolation || input.interpolation || 'linear');
        if (!prop.isInterpolationTypeValid(incoming) || !prop.isInterpolationTypeValid(outgoing)) throw new Error('Interpolation unsupported');
        prepared.push({key: input, incoming: incoming, outgoing: outgoing,
            easeIn: input.easeIn ? coreEase(prop, input.easeIn) : null,
            easeOut: input.easeOut ? coreEase(prop, input.easeOut) : null});
    }
    if (args.expression !== undefined && !prop.canSetExpression) throw new Error('Expressions unsupported');
    for (var i = 0; i < prepared.length; i++) {
        var entry = prepared[i], key = entry.key;
        prop.setValueAtTime(key.time, key.value);
        var index = prop.nearestKeyIndex(key.time);
        if (key.interpolation || key.inInterpolation || key.outInterpolation) prop.setInterpolationTypeAtKey(index, entry.incoming, entry.outgoing);
        if (entry.easeIn || entry.easeOut) {
            prop.setTemporalEaseAtKey(index, entry.easeIn || prop.keyInTemporalEase(index), entry.easeOut || prop.keyOutTemporalEase(index));
        }
    }
    if (args.expression !== undefined) {
        if (!prop.canSetExpression) throw new Error('Expressions unsupported');
        prop.expression = args.expression;
        if (prop.expressionError) throw new Error(prop.expressionError);
    }
    return {numKeys: prop.numKeys, expressionError: prop.expressionError || ''};
}
function workflowComposite(args) {
    var comp = workflowComp(args);
    var layer = workflowLayer(comp, args);
    if (args.operation === 'track-matte') {
        if (typeof layer.setTrackMatte !== 'function') throw new Error('UNSUPPORTED: setTrackMatte');
        var matte = workflowLayer(comp, {layerId: args.matteLayerId});
        if (matte.id === layer.id) throw new Error('Cannot use layer as its own matte');
        var types = {alpha: TrackMatteType.ALPHA, alphaInverted: TrackMatteType.ALPHA_INVERTED, luma: TrackMatteType.LUMA, lumaInverted: TrackMatteType.LUMA_INVERTED};
        layer.setTrackMatte(matte, types[args.matteType]);
    } else if (args.operation === 'parent') {
        layer.parent = args.parentLayerId ? workflowLayer(comp, {layerId: args.parentLayerId}) : null;
    } else if (args.operation === 'adjustment') layer.adjustmentLayer = true;
    return {layerId: layer.id, operation: args.operation};
}
function workflowMesh(args) {
    var comp = workflowComp(args);
    if (typeof comp.layers.addParametricMesh !== 'function' || typeof ParametricMeshType === 'undefined') throw new Error('UNSUPPORTED: parametric mesh scripting on this build');
    var types = {cube: ParametricMeshType.CUBE, sphere: ParametricMeshType.SPHERE, plane: ParametricMeshType.PLANE, torus: ParametricMeshType.TORUS, cone: ParametricMeshType.CONE, cylinder: ParametricMeshType.CYLINDER};
    var layer = comp.layers.addParametricMesh(args.name || args.meshType, types[args.meshType]);
    return {layerId: layer.id, name: layer.name, renderer: comp.renderer, message: 'Inspect mesh property paths before setting dimensions or bevels'};
}
function workflowCapabilities() {
    var effects = [];
    for (var i = 0; i < app.effects.length; i++) effects.push({name: app.effects[i].displayName, matchName: app.effects[i].matchName, category: app.effects[i].category});
    return {version: app.version, buildNumber: app.buildNumber, os: $.os, protocol: 2, parametricMeshClass: typeof ParametricMeshLayer !== 'undefined', variableFontAxes: 'Probe an animator group before use', effects: effects};
}
function workflowPreview(args) {
    var comp = workflowComp(args);
    var output = new File(args.outputPath);
    if (!/\.png$/i.test(output.name)) throw new Error('Output must be a PNG file');
    if (output.exists) throw new Error('Output exists; choose a new path');
    if (!output.parent.exists) throw new Error('Output directory does not exist');
    if (args.time >= comp.duration) throw new Error('Time exceeds composition duration');
    comp.saveFrameToPng(args.time, output);
    return {path: output.fsName, time: args.time, message: 'Review color management against the AE viewer'};
}
function workflowScene(args) {
    var comp = workflowComp(args);
    if (args.operation === 'renderer') {
        var found = false;
        for (var i = 0; i < comp.renderers.length; i++) if (comp.renderers[i] === args.renderer) found = true;
        if (!found) throw new Error('Unsupported renderer; inspect renderers first');
        comp.renderer = args.renderer;
        return {renderer: comp.renderer};
    }
    var layer;
    if (args.operation === 'null') layer = comp.layers.addNull();
    else if (args.operation === 'camera') layer = comp.layers.addCamera(args.name || 'Camera', [comp.width / 2, comp.height / 2]);
    else {
        layer = comp.layers.addLight(args.name || 'Light', [comp.width / 2, comp.height / 2]);
        var types = {spot: LightType.SPOT, parallel: LightType.PARALLEL, point: LightType.POINT, ambient: LightType.AMBIENT};
        layer.lightType = types[args.lightType || 'spot'];
    }
    if (args.name) layer.name = args.name;
    return {layerId: layer.id, name: layer.name};
}
function workflowSetProperty(args) {
    var prop = workflowProperty(workflowLayer(workflowComp(args), args), args.propertyPath);
    if (prop.numKeys) throw new Error('Animated property: use animate-property to preserve keyframes');
    prop.setValue(args.value);
    return {value: prop.value};
}
function workflowImport(args) {
    var file = new File(args.filePath);
    if (!file.exists) throw new Error('Media file not found');
    var comp = workflowComp(args);
    var footage = app.project.importFile(new ImportOptions(file));
    var layer = comp.layers.add(footage);
    return {itemId: footage.id, layerId: layer.id};
}
function workflowFonts() {
    if (!app.fonts) throw new Error('UNSUPPORTED: font discovery');
    var result = [], groups = app.fonts.allFonts;
    for (var i = 0; i < groups.length; i++) for (var j = 0; j < groups[i].length; j++) {
        var font = groups[i][j];
        var item = {postScriptName: font.postScriptName, familyName: font.familyName, styleName: font.styleName};
        try { item.axes = font.designAxesData; } catch (_) {}
        result.push(item);
    }
    return {fonts: result};
}
function workflowTextAnimator(args) {
    var layer = workflowLayer(workflowComp(args), args);
    if (!(layer instanceof TextLayer)) throw new Error('Target is not text');
    if ((!args.axisTag && !args.propertyMatchName) || (args.axisTag && args.propertyMatchName)) throw new Error('Provide exactly one axisTag or propertyMatchName');
    var animators = layer.property('ADBE Text Properties').property('ADBE Text Animators');
    var animator = animators.addProperty('ADBE Text Animator');
    animator.name = args.name || 'MCP Animator';
    var props = animator.property('ADBE Text Animator Properties');
    var prop;
    if (args.axisTag) {
        if (typeof props.addVariableFontAxis !== 'function') throw new Error('UNSUPPORTED: variable font axes');
        prop = props.addVariableFontAxis(args.axisTag);
    } else prop = props.addProperty(args.propertyMatchName);
    if (!prop) throw new Error('Animator property unavailable');
    var propIndex = prop.propertyIndex;
    // Selectors are separate indexed groups; reacquire animator properties after additions.
    animator.property('ADBE Text Selectors').addProperty('ADBE Text Selector');
    return {layerId: layer.id, animatorIndex: animator.propertyIndex, propertyIndex: propIndex, message: 'Inspect animator/selectors for match-name paths, then animate-property'};
}
function workflowEffect(args) {
    var layer = workflowLayer(workflowComp(args), args);
    var effects = layer.property('ADBE Effect Parade');
    if (!effects || !effects.canAddProperty(args.effectMatchName)) throw new Error('Effect unavailable on target');
    var effect = effects.addProperty(args.effectMatchName);
    return {index: effect.propertyIndex, matchName: effect.matchName, message: 'Inspect effect properties, then set-property or animate-property'};
}
function workflowMask(args) {
    var layer = workflowLayer(workflowComp(args), args);
    var masks = layer.property('ADBE Mask Parade');
    if (!masks) throw new Error('Masks unsupported on target');
    var mask = masks.addProperty('ADBE Mask Atom');
    var shape = new Shape();
    shape.vertices = args.vertices; shape.closed = true;
    var tangents = [];
    for (var i = 0; i < args.vertices.length; i++) tangents.push([0, 0]);
    shape.inTangents = tangents; shape.outTangents = tangents;
    mask.property('ADBE Mask Shape').setValue(shape);
    if (args.feather) mask.property('ADBE Mask Feather').setValue(args.feather);
    return {maskIndex: mask.propertyIndex};
}
