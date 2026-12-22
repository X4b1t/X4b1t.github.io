import { readFileSync } from "node:fs";
import { openStore } from "./store";
import { createApi } from "./api";
const {
  BOT_TOKEN,
  ADMIN_IDS = "",
  DB_PATH = "magma.db",
  PORT = "3000",
} = process.env;
if (
  !BOT_TOKEN ||
  !readFileSync("dist/index.html", "utf8").includes("telegram-web-app.js")
)
  throw Error("Укажите BOT_TOKEN и выполните npm run build:live");
const store = openStore(DB_PATH);
const server = createApi(
  store,
  BOT_TOKEN,
  ADMIN_IDS.split(",").map((s) => s.trim()),
).listen(Number(PORT), () => console.log("Magma API ready"));
process.on("SIGTERM", () => server.close(() => store.close()));
