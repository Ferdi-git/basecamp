import { handle } from './handle.js';
Deno.serve((req: Request) => handle(req, Deno.env.toObject(), fetch));
