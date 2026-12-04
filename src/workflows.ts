import { toolRegistrar } from "./register-tool.js";
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { Bridge } from './bridge.js';

const id = z.number().int().positive();
const target = { compId: id, layerId: id };
const propertyPath = z.array(z.union([z.string().min(1), id])).min(1).max(32);
const ease = z.array(z.object({speed: z.number().finite(), influence: z.number().min(0.1).max(100)})).min(1).max(3);
const interpolation = z.enum(['linear', 'hold', 'bezier']);
const value = z.union([z.number().finite(), z.array(z.number().finite()).min(1).max(4), z.boolean()]);

export function registerWorkflowTools(server: McpServer, bridge: Bridge) {
  const registerTool = toolRegistrar(server);
  const catalog: {name: string; description: string; command: string; parameters: string[]}[] = [];
  function tool(name: string, description: string, command: string, schema: z.ZodRawShape) {
    catalog.push({name, description, command, parameters: Object.keys(schema)});
    registerTool(name, description, schema, async (args) => {
      try {
        const requestId = bridge.enqueue(command, args);
        const text = await bridge.wait(requestId);
        const status = JSON.parse(text).status;
        return { content: [{ type: 'text' as const, text }], isError: status === 'failed' || status === 'expired' };
      } catch (error) {
        return { content: [{ type: 'text' as const, text: JSON.stringify({status: 'failed', message: String(error)}) }], isError: true };
      }
    });
  }
  tool('inspect-project', 'List every project item with stable IDs, missing-footage paths and composition settings.', 'projectInspect', {});
  tool('relink-media', 'Replace file-backed footage by item ID, preserving references. Replacement may change interpretation; inspect after use.', 'relinkMedia', {
    itemId: id, filePath: z.string().min(1)
  });
  tool('save-project-as', 'Save to a new absolute .aep path. Existing files are never overwritten; changes the project current save path.', 'saveProject', {outputPath: z.string().min(1)});
  tool('precompose-layers', 'Precompose stable layer IDs with all attributes moved. Reinspect IDs afterward.', 'precompose', {
    compId: id, layerIds: z.array(id).min(1).max(1000), name: z.string().min(1)
  });
  tool('inspect-render-queue', 'Inspect queue status, IDs, output paths and templates. Indices are not stable; verify before rendering.', 'queueStatus', {});
  tool('get-render-templates', 'Discover installed render/output templates using a temporary queue item removed immediately. Unavailable in read-only mode.', 'renderTemplates', {compId: id});
  tool('submit-render', 'Add a disabled job using exact installed template names. Only single-file AVI/QuickTime output is supported. No automatic rendering or overwrite.', 'queueSubmit', {
    compId: id, outputPath: z.string().min(1), renderTemplate: z.string().min(1), outputTemplate: z.string().min(1)
  });
  tool('render-queue-item', 'Explicitly render one verified queue item. Blocking AE operation: poll requestId after timeout, do not retry. Other jobs are temporarily disabled.', 'queueRender', {
    queueIndex: id, compId: id, outputPath: z.string().min(1), confirm: z.literal(true)
  });
  tool('list-fonts', 'List installed font PostScript names and available design axes.', 'fonts', {});
  tool('add-text-animator', 'Add a text animator and range selector. Provide either an axis tag from list-fonts or an inspected animator property match name. Does not replace existing animators.', 'textAnimator', {
    ...target, name: z.string().optional(), axisTag: z.string().length(4).optional(), propertyMatchName: z.string().min(1).optional()
  });
  tool('add-effect', 'Add an installed effect by match name from get-capabilities. Inspect the resulting index to edit controls.', 'addEffect', {...target, effectMatchName: z.string().min(1)});
  tool('add-mask', 'Add a closed polygon mask without changing existing masks.', 'addMask', {
    ...target, vertices: z.array(z.tuple([z.number().finite(), z.number().finite()])).min(3).max(1000),
    feather: z.tuple([z.number().min(0), z.number().min(0)]).optional()
  });
  tool('get-capabilities', 'Inspect AE version/build and installed effects. Requires updated bridge.', 'capabilities', {});
  tool('inspect-properties', 'List layers by stable ID, renderers, or child properties with match names. Traverse propertyPath incrementally.', 'inspect', {
    compId: id, layerId: id.optional(), propertyPath: propertyPath.optional()
  });
  tool('style-text', 'Create or style editable text. Refuses to overwrite animated Source Text. Reports actual font for substitution checks.', 'typography', {
    compId: id, layerId: id.optional(), text: z.string().max(20000).optional(), font: z.string().optional(),
    fontSize: z.number().positive().max(1296).optional(), fillColor: z.tuple([z.number().min(0).max(1), z.number().min(0).max(1), z.number().min(0).max(1)]).optional()
  });
  tool('animate-property', 'Set keyframes without deleting existing animation. Supports numeric properties and optional expressions; reports expression errors. Changes before an error may remain; undo in AE.', 'animateProperty', {
    ...target, propertyPath,
    keyframes: z.array(z.object({time: z.number().min(0), value, interpolation: interpolation.optional(), inInterpolation: interpolation.optional(), outInterpolation: interpolation.optional(), easeIn: ease.optional(), easeOut: ease.optional()})).max(1000),
    expression: z.string().max(20000).optional()
  });
  tool('set-property', 'Set an inspected property using match-name/index path. Refuses animated properties. Useful for mesh dimensions, camera focus and effect controls.', 'setProperty', {...target, propertyPath, value});
  tool('set-compositing', 'Set explicit track matte source, parent, or adjustment layer. Uses stable layer IDs.', 'composite', {
    ...target, ...{
      operation: z.enum(['track-matte', 'parent', 'adjustment']), matteLayerId: id.optional(),
      matteType: z.enum(['alpha', 'alphaInverted', 'luma', 'lumaInverted']).default('alpha'), parentLayerId: id.optional()
    }
  });
  tool('create-mesh', 'Create a native parametric mesh if supported by the installed build. Inspect properties to edit geometry; select a supported 3D renderer first.', 'createMesh', {
    compId: id, name: z.string().optional(), meshType: z.enum(['cube', 'sphere', 'plane', 'torus', 'cone', 'cylinder'])
  });
  tool('create-scene-element', 'Create camera, light or null, or select an exact renderer returned by inspect-properties.', 'scene', {
    compId: id, operation: z.enum(['camera', 'light', 'null', 'renderer']), name: z.string().optional(),
    renderer: z.string().optional(), lightType: z.enum(['spot', 'parallel', 'point', 'ambient']).optional()
  });
  tool('import-media', 'Import an existing local media file into a composition. Does not alter source media.', 'importMedia', {
    compId: id, filePath: z.string().min(1)
  });
  tool('export-preview-frame', 'Write a PNG review frame to an existing directory on the AE workstation; never overwrites files.', 'previewFrame', {
    compId: id, time: z.number().min(0), outputPath: z.string().min(1)
  });
  registerTool('get-workflow-help', 'Generated catalog for canonical workflow tools (legacy tools remain available).', {}, async () => ({
    content: [{type: 'text', text: JSON.stringify({tools: catalog}, null, 2)}]
  }));

}
