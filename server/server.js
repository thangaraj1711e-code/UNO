import { createUnoServer } from './app.js';

const PORT = Number.parseInt(process.env.PORT || '3001', 10);
const { httpServer } = createUnoServer({ serveClientDist: true });

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`UNO Multiplayer server listening on http://0.0.0.0:${PORT}`);
});
