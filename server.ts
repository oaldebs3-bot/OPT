import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database("gas_distribution.db");

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS families (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    head_name TEXT NOT NULL,
    national_id TEXT UNIQUE NOT NULL,
    member_count INTEGER NOT NULL,
    address TEXT, -- This will be used as the region/neighborhood
    phone TEXT,
    last_received_at DATETIME,
    notified_at DATETIME,
    agent_id INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(agent_id) REFERENCES agents(id)
  );

  CREATE TABLE IF NOT EXISTS distributions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    family_id INTEGER,
    received_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(family_id) REFERENCES families(id)
  );

  CREATE TABLE IF NOT EXISTS agents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    type TEXT NOT NULL, -- 'معتمد' or 'مندوب'
    phone TEXT,
    region TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

// Migration: Add agent_id to families if it doesn't exist
try {
  db.exec("ALTER TABLE families ADD COLUMN agent_id INTEGER REFERENCES agents(id)");
} catch (e) {
  // Column already exists or table doesn't exist yet
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.get("/api/families", (req, res) => {
    const families = db.prepare(`
      SELECT f.*, a.name as agent_name, a.phone as agent_phone,
      (SELECT COUNT(*) FROM distributions d WHERE d.family_id = f.id) as total_received
      FROM families f
      LEFT JOIN agents a ON f.agent_id = a.id
      ORDER BY last_received_at ASC, created_at ASC
    `).all();
    res.json(families);
  });

  app.post("/api/families/auto-assign", (req, res) => {
    try {
      // Simple algorithm: Match family address with agent region
      const families = db.prepare("SELECT id, address FROM families WHERE agent_id IS NULL").all() as any[];
      const agents = db.prepare("SELECT id, region FROM agents").all() as any[];

      let assignedCount = 0;
      const updateStmt = db.prepare("UPDATE families SET agent_id = ? WHERE id = ?");

      for (const family of families) {
        const matchingAgent = agents.find(a => a.region === family.address);
        if (matchingAgent) {
          updateStmt.run(matchingAgent.id, family.id);
          assignedCount++;
        }
      }
      res.json({ success: true, assignedCount });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/families", (req, res) => {
    const { head_name, national_id, member_count, address, phone } = req.body;
    try {
      const info = db.prepare(`
        INSERT INTO families (head_name, national_id, member_count, address, phone)
        VALUES (?, ?, ?, ?, ?)
      `).run(head_name, national_id, member_count, address, phone);
      res.json({ id: info.lastInsertRowid });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post("/api/distribute/:familyId", (req, res) => {
    const { familyId } = req.params;
    const now = new Date().toISOString();
    
    const transaction = db.transaction(() => {
      db.prepare("INSERT INTO distributions (family_id, received_at) VALUES (?, ?)").run(familyId, now);
      db.prepare("UPDATE families SET last_received_at = ? WHERE id = ?").run(now, familyId);
    });

    try {
      transaction();
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/notify/:familyId", (req, res) => {
    const { familyId } = req.params;
    const now = new Date().toISOString();
    try {
      db.prepare("UPDATE families SET notified_at = ? WHERE id = ?").run(now, familyId);
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get("/api/stats", (req, res) => {
    const totalFamilies = db.prepare("SELECT COUNT(*) as count FROM families").get() as any;
    const totalDistributions = db.prepare("SELECT COUNT(*) as count FROM distributions").get() as any;
    const totalAgents = db.prepare("SELECT COUNT(*) as count FROM agents").get() as any;
    const recentDistributions = db.prepare(`
      SELECT f.head_name, d.received_at 
      FROM distributions d 
      JOIN families f ON d.family_id = f.id 
      ORDER BY d.received_at DESC LIMIT 5
    `).all();

    res.json({
      totalFamilies: totalFamilies.count,
      totalDistributions: totalDistributions.count,
      totalAgents: totalAgents.count,
      recentDistributions
    });
  });

  // Agents API
  app.get("/api/agents", (req, res) => {
    const agents = db.prepare("SELECT * FROM agents ORDER BY name ASC").all();
    res.json(agents);
  });

  app.post("/api/agents", (req, res) => {
    const { name, type, phone, region } = req.body;
    try {
      const info = db.prepare(`
        INSERT INTO agents (name, type, phone, region)
        VALUES (?, ?, ?, ?)
      `).run(name, type, phone, region);
      res.json({ id: info.lastInsertRowid });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.delete("/api/agents/:id", (req, res) => {
    try {
      db.prepare("DELETE FROM agents WHERE id = ?").run(req.params.id);
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
