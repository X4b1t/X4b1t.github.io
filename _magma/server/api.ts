import express from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { validate } from "@tma.js/init-data-node";
import { z } from "zod";
import { Problem, schema, type Actor } from "../src/domain";
import type { openStore } from "./store";
import { advise } from "./ai";
export function authenticate(
  header: string,
  token: string,
  admins: string[],
): Actor {
  if (!header.startsWith("tma ") || !token) throw Error();
  const raw = header.slice(4);
  const params = new URLSearchParams(raw);
  if (new Set(params.keys()).size !== params.size) throw Error();
  validate(raw, token, { expiresIn: 3600 });
  if (Number(params.get("auth_date")) > Date.now() / 1000 + 60) throw Error();
  const user = z
    .object({
      id: z.number().int().positive(),
      first_name: z.string().min(1),
      last_name: z.string().optional(),
    })
    .parse(JSON.parse(params.get("user") ?? "null"));
  const id = String(user.id);
  return {
    id,
    admin: admins.includes(id),
    name: [user.first_name, user.last_name].join(" ").trim().slice(0, 100),
  };
}
export function createApi(
  store: ReturnType<typeof openStore>,
  token: string,
  admins: string[],
) {
  const app = express();
  app.disable("x-powered-by");
  app.use(
    helmet({
      crossOriginOpenerPolicy: false,
      frameguard: false,
      contentSecurityPolicy: {
        directives: {
          "script-src": ["'self'", "https://telegram.org"],
          "frame-ancestors": [
            "'self'",
            "https://web.telegram.org",
            "https://*.telegram.org",
          ],
        },
      },
    }),
  );
  app.get("/health", (_, res) => {
    res.json({ ok: true });
  });
  app.use(
    "/api",
    rateLimit({ windowMs: 60000, limit: 1200 }),
    express.json({ limit: "4kb" }),
    (req, res, next) => {
      res.set("Cache-Control", "no-store");
      try {
        res.locals.actor = authenticate(
          req.get("authorization") ?? "",
          token,
          admins,
        );
        next();
      } catch {
        res.status(401).json({ error: "Войдите заново через Telegram" });
      }
    },
  );
  app.post("/api/action", (req, res) => {
    res.json(store.run(res.locals.actor, schema.parse(req.body)));
  });
  app.post(
    "/api/advice",
    rateLimit({
      windowMs: 60000,
      limit: 8,
      keyGenerator: (_, res) => res.locals.actor.id,
      message: { error: "Слишком много запросов. Повторите через минуту." },
    }),
    async (req, res) => {
      const { query } = z
        .object({ query: z.string().trim().min(1).max(220) })
        .parse(req.body);
      const { me } = store.run(
        { ...res.locals.actor, admin: false },
        { type: "view" },
      );
      res.json(await advise(query, me.mixes));
    },
  );
  app.use(express.static("dist"));
  const errors: express.ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof Problem) {
      res.status(409).json({ error: err.message });
      return;
    }
    if (err instanceof z.ZodError || err.status === 400 || err.status === 413) {
      res.status(400).json({ error: "Проверьте ввод" });
      return;
    }
    console.error("Request failed", err.name);
    res.status(500).json({ error: "Ошибка сервера. Попробуйте ещё раз." });
  };
  app.use(errors);
  return app;
}
