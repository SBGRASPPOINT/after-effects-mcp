import { toolRegistrar } from "./register-tool.js";
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { Bridge } from './bridge.js';

const id = z.number().int().positive();
const target = { compId: id, layerId: id };
const propertyPath = z.array(z.union([z.string().min(1), id])).min(1).max(32);
const value = z.union([z.number().finite(), z.array(z.number().finite()).min(1).max(4), z.boolean()]);

export function registerWorkflowTools(server: McpServer, bridge: Bridge) {
  const registerTool = toolRegistrar(server);
  function tool(name: string, description: string, command: string, schema: z.ZodRawShape) {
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
    keyframes: z.array(z.object({time: z.number().min(0), value, interpolation: z.enum(['linear', 'hold']).optional()})).max(1000),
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
}
