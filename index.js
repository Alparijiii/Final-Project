import express from "express";
import { Pool } from "pg";
import { engine } from "express-handlebars";
import session from "express-session";
import path from "path";
import bcrypt from "bcrypt";
import { fileURLToPath } from "url";


const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

// DB
const db = new Pool({
  user: "postgres",
  host: "localhost",
  database: "portofolio_web",
  password: "24agustus2003",
  port: 5432,
});

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));
app.use(
  session({
    secret: "rahasia_super_admin",
    resave: false,
    saveUninitialized: true,
  })
);

app.use((req, res, next) => {
  res.locals.isAdmin = req.session.isAdmin || false;
  res.locals.year = new Date().getFullYear();
  next();
});

app.engine(
  "hbs",
  engine({
    extname: ".hbs",
    defaultLayout: "main",
    layoutsDir: path.join(__dirname, "views/layouts"),
    partialsDir: path.join(__dirname, "views/partials"),
  })
);
app.set("view engine", "hbs");
app.set("views", path.join(__dirname, "views"));
app.get("/", async (req, res) => {
  try {
    const result = await db.query("SELECT * FROM projects ORDER BY id DESC");
    res.render("home", { projects: result.rows });
  } catch (err) {
    console.error("DB error:", err);
    res.status(500).send("Database error");
  }
});

app.get("/login", (req, res) => {
  res.render("login");
});

app.post("/login", async (req, res) => {
  const { email, password } = req.body;
  try {
    const q = `SELECT * FROM "user" WHERE "email" = $1`;
    const result = await db.query(q, [email]);
    const user = result.rows[0];
    if (!user) return res.render("login", { error: "Email not found" });

    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.render("login", { error: "Invalid password" });

    req.session.isAdmin = true;
    req.session.user = { username: user.username, email: user.email };
    res.redirect("/");
  } catch (err) {
    console.error("Login error:", err);
    res.render("login", { error: "Login error" });
  }
});

app.get("/logout", (req, res) => {
  req.session.destroy(() => res.redirect("/"));
});

app.get("/add-project", (req, res) => {
  if (!req.session.isAdmin) return res.redirect("/login");
  res.render("add-project");
});

import multer from "multer";

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, "public/uploads"));
  },
  filename: (req, file, cb) => {
    const uniqueName = Date.now() + "-" + file.originalname;
    cb(null, uniqueName);
  },
});
const upload = multer({ storage });

app.post("/add-project", upload.single("image"), async (req, res) => {
  if (!req.session.isAdmin) return res.redirect("/login");

  const { name, description, technologies } = req.body;
  const imagePath = req.file ? `/uploads/${req.file.filename}` : null;

  try {
    await db.query(
      "INSERT INTO projects (name, description, technologies, image) VALUES ($1,$2,$3,$4)",
      [name, description, technologies, imagePath]
    );
    res.redirect("/");
  } catch (err) {
    console.error("Add project error:", err);
    res.status(500).send("Error adding project");
  }
});

app.post("/delete-project/:id", async (req, res) => {
  if (!req.session.isAdmin) return res.redirect("/login");
  try {
    await db.query("DELETE FROM projects WHERE id = $1", [req.params.id]);
    res.redirect("/");
  } catch (err) {
    console.error("Delete project error:", err);
    res.status(500).send("Error deleting project");
  }
});

app.listen(PORT, () => console.log(`✅ Server running at http://localhost:${PORT}`));