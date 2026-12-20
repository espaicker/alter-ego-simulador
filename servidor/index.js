/** npm run servidor   (porta 3001; PORTA=xxxx ou PORT=xxxx muda) */
import { networkInterfaces } from "node:os";
import { criarApp } from "./app.js";
import { ligarTempoReal } from "./tempo-real.js";

const porta = Number(process.env.PORTA ?? process.env.PORT ?? 3001);
const app = criarApp();
const server = app.listen(porta, "0.0.0.0", () => {
  console.log(`Mesa do Alter Ego em http://localhost:${porta}`);
  for (const lista of Object.values(networkInterfaces()))
    for (const r of lista ?? []) if (r.family === "IPv4" && !r.internal) console.log(`No celular (mesma rede): http://${r.address}:${porta}`);
});
ligarTempoReal(server, app);
