import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import { GoogleGenAI } from "@google/genai";
import solver from "javascript-lp-solver";

const db = new Database("fairmatch.db");

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS students (
    id TEXT PRIMARY KEY,
    name TEXT,
    email TEXT,
    skills TEXT, -- JSON array
    preferences TEXT, -- JSON array of company IDs
    department TEXT,
    year INTEGER,
    gender TEXT,
    resume_text TEXT,
    assigned_company_id TEXT
  );

  CREATE TABLE IF NOT EXISTS companies (
    id TEXT PRIMARY KEY,
    name TEXT,
    capacity INTEGER,
    skill_vector TEXT, -- JSON object {skill: weight}
    preferences TEXT, -- JSON array of student attributes
    soft_skills_weight REAL,
    mode TEXT, -- Remote/Hybrid/Onsite
    department_preference TEXT
  );

  CREATE TABLE IF NOT EXISTS university_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    fairness_penalties TEXT, -- JSON object {department: boolean, year: boolean, gender: boolean}
    external_engine_url TEXT
  );
`);

// Seed data if empty
const studentCount = db.prepare("SELECT COUNT(*) as count FROM students").get() as { count: number };
if (studentCount.count === 0) {
  const insertStudent = db.prepare("INSERT INTO students (id, name, email, skills, preferences, department, year, gender) VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
  const students = [
    ["S1", "Alice Chen", "alice@example.com", JSON.stringify(["React", "TypeScript", "Node.js"]), JSON.stringify(["C1", "C2"]), "CS", 3, "Female"],
    ["S2", "Bob Smith", "bob@example.com", JSON.stringify(["Python", "Data Science", "SQL"]), JSON.stringify(["C2", "C3"]), "Data Science", 4, "Male"],
    ["S3", "Charlie Brown", "charlie@example.com", JSON.stringify(["UI/UX", "Figma", "React"]), JSON.stringify(["C1", "C3"]), "Design", 2, "Non-binary"],
    ["S4", "Diana Prince", "diana@example.com", JSON.stringify(["Java", "Spring Boot", "AWS"]), JSON.stringify(["C1", "C2"]), "CS", 3, "Female"],
    ["S5", "Evan Wright", "evan@example.com", JSON.stringify(["Python", "Machine Learning"]), JSON.stringify(["C3"]), "CS", 4, "Male"],
  ];
  students.forEach(s => insertStudent.run(...s));

  const insertCompany = db.prepare("INSERT INTO companies (id, name, capacity, skill_vector, soft_skills_weight, mode, department_preference) VALUES (?, ?, ?, ?, ?, ?, ?)");
  const companies = [
    ["C1", "TechCorp", 2, JSON.stringify({ "React": 5, "TypeScript": 4, "Node.js": 3 }), 0.5, "Remote", "CS"],
    ["C2", "DataInc", 1, JSON.stringify({ "Python": 5, "SQL": 4, "Data Science": 5 }), 0.3, "Hybrid", "Data Science"],
    ["C3", "DesignHub", 1, JSON.stringify({ "UI/UX": 5, "Figma": 5, "React": 2 }), 0.7, "Onsite", "Design"],
  ];
  companies.forEach(c => insertCompany.run(...c));

  db.prepare("INSERT INTO university_settings (id, fairness_penalties, external_engine_url) VALUES (1, ?, ?)").run(JSON.stringify({ department: true, year: false, gender: true }), "");
}

async function startServer() {
  const app = express();
  app.use(express.json());
  const PORT = 3000;

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

  // --- API Routes ---

  app.get("/api/data", (req, res) => {
    const students = db.prepare("SELECT * FROM students").all();
    const companies = db.prepare("SELECT * FROM companies").all();
    const settings = db.prepare("SELECT * FROM university_settings WHERE id = 1").get();
    res.json({ students, companies, settings });
  });

  app.post("/api/student/resume", async (req, res) => {
    const { resumeText, studentId } = req.body;
    try {
      const model = ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Extract skills, department, year, and name from this resume text. Return ONLY JSON.
        Schema: { name: string, skills: string[], department: string, year: number }
        Resume: ${resumeText}`,
        config: { responseMimeType: "application/json" }
      });
      const response = await model;
      const data = JSON.parse(response.text || "{}");
      
      db.prepare("UPDATE students SET name = ?, skills = ?, department = ?, year = ?, resume_text = ? WHERE id = ?")
        .run(data.name, JSON.stringify(data.skills), data.department, data.year, resumeText, studentId);
      
      res.json(data);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Failed to parse resume" });
    }
  });

  app.post("/api/settings", (req, res) => {
    const { fairness_penalties, external_engine_url } = req.body;
    db.prepare("UPDATE university_settings SET fairness_penalties = ?, external_engine_url = ? WHERE id = 1")
      .run(JSON.stringify(fairness_penalties), external_engine_url);
    res.json({ success: true });
  });

  app.post("/api/match", async (req, res) => {
    const { type } = req.body; // 'mip', 'greedy', or 'external'
    const students = db.prepare("SELECT * FROM students").all() as any[];
    const companies = db.prepare("SELECT * FROM companies").all() as any[];
    const settingsRow = db.prepare("SELECT * FROM university_settings WHERE id = 1").get() as any;
    const settings = JSON.parse(settingsRow.fairness_penalties);

    if (type === 'external' && settingsRow.external_engine_url) {
      try {
        const response = await fetch(settingsRow.external_engine_url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ students, companies, settings })
        });
        const results = await response.json();
        res.json(results);
        return;
      } catch (error) {
        console.error("External engine error:", error);
        res.status(500).json({ error: "External engine failed" });
        return;
      }
    }

    if (type === 'greedy') {
      const results = runGreedyMatching(students, companies);
      res.json(results);
    } else {
      const results = runMIPMatching(students, companies, settings);
      res.json(results);
    }
  });

  function calculateScore(student: any, company: any) {
    const studentSkills = JSON.parse(student.skills || "[]");
    const companySkills = JSON.parse(company.skill_vector || "{}");
    let score = 0;
    studentSkills.forEach((skill: string) => {
      if (companySkills[skill]) {
        score += companySkills[skill];
      }
    });
    
    // Preference bonus
    const prefs = JSON.parse(student.preferences || "[]");
    if (prefs.includes(company.id)) {
      score += 5;
    }

    return score;
  }

  function runGreedyMatching(students: any[], companies: any[]) {
    const assignments: any[] = [];
    const companyCapacities = new Map(companies.map(c => [c.id, c.capacity]));
    const matchedStudents = new Set();

    // Sort students by some criteria or just iterate
    for (const student of students) {
      let bestCompany = null;
      let bestScore = -1;

      for (const company of companies) {
        if (companyCapacities.get(company.id)! > 0) {
          const score = calculateScore(student, company);
          if (score > bestScore) {
            bestScore = score;
            bestCompany = company;
          }
        }
      }

      if (bestCompany && bestScore > 0) {
        assignments.push({ studentId: student.id, companyId: bestCompany.id, score: bestScore });
        companyCapacities.set(bestCompany.id, companyCapacities.get(bestCompany.id)! - 1);
        matchedStudents.add(student.id);
      }
    }

    return { assignments, unmatched: students.filter(s => !matchedStudents.has(s.id)).map(s => s.id) };
  }

  function runMIPMatching(students: any[], companies: any[], settings: any) {
    const model: any = {
      optimize: "score",
      opType: "max",
      constraints: {},
      variables: {},
      ints: {}
    };

    // Constraints: Each student matched to at most 1 company
    students.forEach(s => {
      model.constraints[`student_${s.id}`] = { max: 1 };
    });

    // Constraints: Each company capacity
    companies.forEach(c => {
      model.constraints[`company_${c.id}`] = { max: c.capacity };
    });

    // Variables: x_s_c (binary)
    students.forEach(s => {
      companies.forEach(c => {
        const varName = `x_${s.id}_${c.id}`;
        const baseScore = calculateScore(s, c);
        
        // Apply fairness penalties (soft constraints)
        let fairnessPenalty = 0;
        if (settings.gender && s.gender === 'Male') fairnessPenalty += 0.1; // Example penalty
        // In a real MIP, these would be more complex, but for this demo:
        const finalScore = baseScore - fairnessPenalty;

        model.variables[varName] = {
          score: finalScore,
          [`student_${s.id}`]: 1,
          [`company_${c.id}`]: 1
        };
        model.ints[varName] = 1;
      });
    });

    const solution = solver.Solve(model);
    const assignments: any[] = [];
    const matchedStudents = new Set();

    Object.keys(solution).forEach(key => {
      if (key.startsWith("x_") && solution[key] === 1) {
        const [_, sId, cId] = key.split("_");
        assignments.push({ studentId: sId, companyId: cId, score: calculateScore(students.find(s => s.id === sId), companies.find(c => c.id === cId)) });
        matchedStudents.add(sId);
      }
    });

    return { assignments, unmatched: students.filter(s => !matchedStudents.has(s.id)).map(s => s.id) };
  }

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static("dist"));
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
