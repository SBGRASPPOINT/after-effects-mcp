import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';

// Keep schema inference local to Zod 3 rather than expanding the SDK's Zod 3/4
// compatibility overloads for every tool. Runtime validation remains in the SDK.
export function toolRegistrar(server: McpServer) {
  type Register = (name: string, description: string, shape: z.ZodRawShape,
    handler: (args: Record<string, unknown>) => Promise<CallToolResult>) => void;
  const register = server.tool.bind(server) as unknown as Register;
  return function registerTool<S extends z.ZodRawShape>(name: string, description: string, shape: S,
    handler: (args: z.infer<z.ZodObject<S>>) => Promise<CallToolResult>) {
    register(name, description, shape, handler as (args: Record<string, unknown>) => Promise<CallToolResult>);
  };
}
