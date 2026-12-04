// M2 core workflows; ES3 only. IDs are scoped to the current project/session.
function coreItem(id) {
    for (var i = 1; i <= app.project.numItems; i++) if (app.project.item(i).id === id) return app.project.item(i);
    throw new Error('Project item ID not found');
}
function coreOutput(path, extension) {
    // Require an absolute local/UNC path, never a path relative to AE's working directory.
    if (!/^(?:[a-zA-Z]:[\\\/]|[\\\/]{2}|\/)/.test(path)) throw new Error('Absolute output path required');
    var file = new File(path);
    if (extension && !extension.test(file.name)) throw new Error('Unexpected output extension');
    if (!file.parent.exists) throw new Error('Output directory does not exist');
    if (file.exists) throw new Error('Output exists; choose a new path');
    return file;
}
function coreRelink(args) {
    var item = coreItem(args.itemId);
    if (!(item instanceof FootageItem) || !item.file) throw new Error('Target must be file-backed footage');
    var file = new File(args.filePath);
    if (!file.exists) throw new Error('Replacement file not found');
    item.replace(file);
    return {itemId: item.id, path: item.file.fsName};
}
function coreSave(args) {
    var output = coreOutput(args.outputPath, /\.aep$/i);
    app.project.save(output);
    return {path: app.project.file.fsName};
}
function corePrecompose(args) {
    var comp = workflowComp(args), indices = [], seen = {};
    for (var i = 0; i < args.layerIds.length; i++) {
        if (seen[args.layerIds[i]]) throw new Error('Duplicate layer ID');
        seen[args.layerIds[i]] = true;
        var layer = workflowLayer(comp, {layerId: args.layerIds[i]});
        if (layer.locked) throw new Error('Unlock target layers before precomposing');
        indices.push(layer.index);
    }
    indices.sort(function(a, b) { return a - b; });
    var result = comp.layers.precompose(indices, args.name, true);
    return {compId: result.id, name: result.name, parentCompId: comp.id, message: 'Layer IDs may change across precomposition; inspect both compositions again'};
}
function coreProject() {
    var items = [];
    for (var i = 1; i <= app.project.numItems; i++) {
        var item = app.project.item(i);
        var entry = {id: item.id, name: item.name, type: item instanceof CompItem ? 'composition' : item instanceof FootageItem ? 'footage' : 'folder'};
        if (item instanceof CompItem) { entry.width = item.width; entry.height = item.height; entry.duration = item.duration; entry.frameRate = item.frameRate; }
        if (item instanceof FootageItem && item.file) { entry.path = item.file.fsName; entry.missing = item.footageMissing; }
        items.push(entry);
    }
    return {items: items, path: app.project.file ? app.project.file.fsName : null, bitsPerChannel: app.project.bitsPerChannel};
}
function coreQueueStatus(args) {
    var queue = app.project.renderQueue, items = [];
    for (var i = 1; i <= queue.numItems; i++) {
        var item = queue.item(i), modules = [];
        for (var j = 1; j <= item.numOutputModules; j++) {
            var module = item.outputModule(j);
            modules.push({index: j, path: module.file ? module.file.fsName : null, templates: module.templates});
        }
        items.push({index: i, compId: item.comp.id, status: String(item.status), enabled: item.render, renderTemplates: item.templates, outputs: modules});
    }
    return {rendering: queue.rendering, items: items};
}
function coreRenderTemplates(args) {
    var queue = app.project.renderQueue;
    if (queue.rendering) throw new Error('Cannot probe templates while rendering');
    var probe = queue.items.add(workflowComp(args));
    try { return {render: probe.templates, output: probe.outputModule(1).templates}; }
    finally { probe.remove(); }
}

function coreQueueSubmit(args) {
    var comp = workflowComp(args), queue = app.project.renderQueue;
    if (queue.rendering) throw new Error('Render queue is busy');
    // Single-file AVI/MOV only: no sequence templates or output tokens.
    var output = coreOutput(args.outputPath, /\.(avi|mov)$/i);
    if (/[\[\]#%]/.test(output.name)) throw new Error('Sequence tokens are not supported');
    var item = queue.items.add(comp);
    try {
        var module = item.outputModule(1);
        var found = false, i;
        for (i = 0; i < item.templates.length; i++) if (item.templates[i] === args.renderTemplate) found = true;
        if (!found) throw new Error('Unknown render template');
        item.applyTemplate(args.renderTemplate);
        module = item.outputModule(1);
        found = false;
        for (i = 0; i < module.templates.length; i++) if (module.templates[i] === args.outputTemplate) found = true;
        if (!found) throw new Error('Unknown output template');
        module.applyTemplate(args.outputTemplate);
        // getSettings is documented; reject still/sequence formats even if filename looks like a movie.
        var format = module.getSettings(GetSettingsFormat.STRING).Format;
        if (format !== 'AVI' && format !== 'QuickTime') throw new Error('Only single-file AVI/QuickTime templates are supported');
        module.file = output;
        if (module.file.fsName !== output.fsName) throw new Error('Template changed the output path; choose a matching movie extension');
        item.render = false; // Explicit start tool enables only the selected job.
        return {queueIndex: queue.numItems, compId: comp.id, outputPath: module.file.fsName, enabled: false};
    } catch (error) { item.remove(); throw error; }
}
function coreQueueRender(args) {
    var queue = app.project.renderQueue;
    if (queue.rendering) throw new Error('Render queue is busy');
    if (args.queueIndex > queue.numItems) throw new Error('Queue index no longer exists; inspect queue again');
    var item = queue.item(args.queueIndex);
    if (item.comp.id !== args.compId) throw new Error('Queue item changed; inspect queue again');
    if (item.numOutputModules !== 1) throw new Error('Only one output module supported');
    var output = item.outputModule(1).file;
    if (!output || output.fsName !== new File(args.outputPath).fsName) throw new Error('Output changed; inspect queue again');
    coreOutput(output.fsName, /\.(avi|mov)$/i);
    var format = item.outputModule(1).getSettings(GetSettingsFormat.STRING).Format;
    if (format !== 'AVI' && format !== 'QuickTime') throw new Error('Only single-file AVI/QuickTime templates supported');
    var previous = [], i;
    for (i = 1; i <= queue.numItems; i++) previous.push(queue.item(i).render);
    try {
        for (i = 1; i <= queue.numItems; i++) if (queue.item(i).status === RQItemStatus.QUEUED || queue.item(i).status === RQItemStatus.UNQUEUED) queue.item(i).render = i === args.queueIndex;
        if (!item.render) throw new Error('Selected item is not renderable; resubmit it');
        queue.render();
    } finally {
        for (i = 1; i <= queue.numItems; i++) if (queue.item(i).status === RQItemStatus.QUEUED || queue.item(i).status === RQItemStatus.UNQUEUED) queue.item(i).render = previous[i - 1];
    }
    return {queueIndex: args.queueIndex, status: String(item.status), exists: output.exists};
}
function coreInterpolation(name) {
    return name === 'hold' ? KeyframeInterpolationType.HOLD : name === 'bezier' ? KeyframeInterpolationType.BEZIER : KeyframeInterpolationType.LINEAR;
}
function coreEase(prop, values) {
    var count = prop.propertyValueType === PropertyValueType.TwoD ? 2 : prop.propertyValueType === PropertyValueType.ThreeD ? 3 : 1;
    if (values.length !== 1 && values.length !== count) throw new Error('Ease dimensions do not match property');
    var result = [];
    for (var i = 0; i < count; i++) {
        var value = values[values.length === 1 ? 0 : i];
        result.push(new KeyframeEase(value.speed, value.influence));
    }
    return result;
}
