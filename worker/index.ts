import ai from "../data/ai.json";
import type { AiLogo, FlagLogo, ServiceLogo } from "../data/catalog";
import coins from "../data/coins.json";
import exchanges from "../data/exchanges.json";
import flags from "../data/flags.json";
import services from "../data/services.json";
import { version } from "../package.json";
import { createHandler, type Environment, type IconCache } from "./handler";

const cache = (globalThis as unknown as { caches?: { default?: IconCache } }).caches?.default;
const handle = createHandler(coins, exchanges, ai as AiLogo[], cache, services as ServiceLogo[], flags as FlagLogo[]);

export default {
  fetch(request: Request, env: Environment): Promise<Response> {
    if (new URL(request.url).pathname === "/version") {
      return Promise.resolve(Response.json({ name: "logos.marketmaker.cc", version }, { headers: { "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store" } }));
    }
    return handle(request, env);
  },
};
