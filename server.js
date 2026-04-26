"use strict";

const http = require("http");
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { spawn } = require("child_process");
const { URL } = require("url");

const ROOT_DIR = __dirname;
const ENV_PATH = path.join(ROOT_DIR, ".env");
const LOCAL_STORE_PATH = path.join(os.tmpdir(), "personal-portfolio-data.json");

function loadEnvFile(filePath) {
    if (!fs.existsSync(filePath)) {
        return;
    }

    const contents = fs.readFileSync(filePath, "utf8");

    contents.split(/\r?\n/).forEach((line) => {
        const trimmed = line.trim();

        if (!trimmed || trimmed.startsWith("#")) {
            return;
        }

        const separatorIndex = trimmed.indexOf("=");
        if (separatorIndex === -1) {
            return;
        }

        const key = trimmed.slice(0, separatorIndex).trim();
        const value = trimmed.slice(separatorIndex + 1).trim();

        if (!process.env[key]) {
            process.env[key] = value;
        }
    });
}

loadEnvFile(ENV_PATH);

const config = {
    port: Number(process.env.PORT || 3000),
    psqlPath: process.env.PSQL_PATH || "C:\\Program Files\\PostgreSQL\\15\\bin\\psql.exe",
    pgHost: process.env.PGHOST || "localhost",
    pgPort: process.env.PGPORT || "5432",
    pgDatabase: process.env.PGDATABASE || "postgres",
    pgUser: process.env.PGUSER || "postgres",
    pgPassword: process.env.PGPASSWORD || ""
};

const MIME_TYPES = {
    ".css": "text/css; charset=utf-8",
    ".html": "text/html; charset=utf-8",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".webp": "image/webp"
};

let activeStorage = "local";
let storageWarning = "Using local file storage.";

function sendJson(response, statusCode, payload) {
    response.writeHead(statusCode, {
        "Content-Type": "application/json; charset=utf-8"
    });
    response.end(JSON.stringify(payload));
}

function sendText(response, statusCode, message) {
    response.writeHead(statusCode, {
        "Content-Type": "text/plain; charset=utf-8"
    });
    response.end(message);
}

function readRequestBody(request) {
    return new Promise((resolve, reject) => {
        let body = "";

        request.on("data", (chunk) => {
            body += chunk.toString();

            if (body.length > 2_000_000) {
                reject(new Error("Request body is too large."));
                request.destroy();
            }
        });

        request.on("end", () => {
            if (!body) {
                resolve({});
                return;
            }

            try {
                resolve(JSON.parse(body));
            } catch {
                reject(new Error("Invalid JSON body."));
            }
        });

        request.on("error", reject);
    });
}

function sqlValue(value) {
    if (value === null || value === undefined) {
        return "NULL";
    }

    return `'${String(value).replace(/'/g, "''")}'`;
}

function sqlJson(value) {
    return `${sqlValue(JSON.stringify(value || null))}::jsonb`;
}

function formatBrandName(fullName) {
    const cleaned = String(fullName || "").trim().replace(/\s+/g, " ");

    if (!cleaned) {
        return "YourName";
    }

    return cleaned
        .split(" ")
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
        .join("");
}

function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
    const hash = crypto.pbkdf2Sync(password, salt, 120000, 64, "sha512").toString("hex");
    return { salt, hash };
}

function verifyPassword(password, salt, expectedHash) {
    const calculated = hashPassword(password, salt).hash;
    return crypto.timingSafeEqual(Buffer.from(calculated, "hex"), Buffer.from(expectedHash, "hex"));
}

function stripSecrets(user) {
    if (!user) {
        return null;
    }

    const cleanUser = { ...user };
    delete cleanUser.passwordHash;
    delete cleanUser.passwordSalt;
    return cleanUser;
}

function ensureLocalStore() {
    if (!fs.existsSync(LOCAL_STORE_PATH)) {
        fs.writeFileSync(LOCAL_STORE_PATH, JSON.stringify({ users: [] }, null, 2));
    }
}

function readLocalStore() {
    ensureLocalStore();
    return JSON.parse(fs.readFileSync(LOCAL_STORE_PATH, "utf8"));
}

function writeLocalStore(store) {
    fs.writeFileSync(LOCAL_STORE_PATH, JSON.stringify(store, null, 2));
}

function runPsql(sql) {
    return new Promise((resolve, reject) => {
        if (!config.pgPassword) {
            reject(new Error("PostgreSQL password is missing. Add it in the .env file before using signup or login."));
            return;
        }

        const child = spawn(config.psqlPath, [
            "-X",
            "-t",
            "-A",
            "-v",
            "ON_ERROR_STOP=1",
            "-h",
            config.pgHost,
            "-p",
            config.pgPort,
            "-U",
            config.pgUser,
            "-d",
            config.pgDatabase,
            "-c",
            sql
        ], {
            env: {
                ...process.env,
                PGPASSWORD: config.pgPassword
            },
            windowsHide: true
        });

        let stdout = "";
        let stderr = "";

        child.stdout.on("data", (chunk) => {
            stdout += chunk.toString();
        });

        child.stderr.on("data", (chunk) => {
            stderr += chunk.toString();
        });

        child.on("error", reject);

        child.on("close", (code) => {
            if (code !== 0) {
                reject(new Error(stderr.trim() || "PostgreSQL command failed."));
                return;
            }

            resolve(stdout.trim());
        });
    });
}

async function ensureSchemaRemote() {
    const sql = `
        CREATE TABLE IF NOT EXISTS portfolio_users (
            id BIGSERIAL PRIMARY KEY,
            full_name TEXT NOT NULL,
            username TEXT NOT NULL UNIQUE,
            email TEXT NOT NULL UNIQUE,
            phone TEXT NOT NULL,
            password_hash TEXT NOT NULL,
            password_salt TEXT NOT NULL,
            brand_name TEXT NOT NULL,
            profile_json JSONB,
            resume_json JSONB,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
    `;

    await runPsql(sql);
}

async function getUserByUsernameRemote(username, includeSecrets = false) {
    const secretFields = includeSecrets ? `, password_hash AS "passwordHash", password_salt AS "passwordSalt"` : "";
    const sql = `
        SELECT row_to_json(user_row)
        FROM (
            SELECT
                id,
                full_name AS "fullName",
                username,
                email,
                phone,
                brand_name AS "brandName",
                profile_json AS profile,
                resume_json AS resume
                ${secretFields}
            FROM portfolio_users
            WHERE username = ${sqlValue(username)}
        ) AS user_row;
    `;

    const output = await runPsql(sql);
    return output ? JSON.parse(output) : null;
}

async function createUserRemote({ fullName, username, email, phone, password }) {
    const existingSql = `
        SELECT row_to_json(existing_row)
        FROM (
            SELECT username, email
            FROM portfolio_users
            WHERE username = ${sqlValue(username)} OR email = ${sqlValue(email)}
            LIMIT 1
        ) AS existing_row;
    `;
    const existing = await runPsql(existingSql);

    if (existing) {
        const duplicate = JSON.parse(existing);
        const message = duplicate.username === username
            ? "This username already exists. Please use a different username."
            : "This email already exists. Please use a different email.";
        const error = new Error(message);
        error.statusCode = 409;
        throw error;
    }

    const { salt, hash } = hashPassword(password);
    const brandName = formatBrandName(fullName);

    const insertSql = `
        WITH created AS (
            INSERT INTO portfolio_users (
                full_name,
                username,
                email,
                phone,
                password_hash,
                password_salt,
                brand_name
            )
            VALUES (
                ${sqlValue(fullName)},
                ${sqlValue(username)},
                ${sqlValue(email)},
                ${sqlValue(phone)},
                ${sqlValue(hash)},
                ${sqlValue(salt)},
                ${sqlValue(brandName)}
            )
            RETURNING *
        )
        SELECT row_to_json(created_row)
        FROM (
            SELECT
                id,
                full_name AS "fullName",
                username,
                email,
                phone,
                brand_name AS "brandName",
                profile_json AS profile,
                resume_json AS resume
            FROM created
        ) AS created_row;
    `;

    const created = await runPsql(insertSql);
    return JSON.parse(created);
}

async function updateProfileRemote(username, profile) {
    const updateSql = `
        WITH updated AS (
            UPDATE portfolio_users
            SET
                profile_json = ${sqlJson(profile)},
                updated_at = NOW()
            WHERE username = ${sqlValue(username)}
            RETURNING *
        )
        SELECT row_to_json(updated_row)
        FROM (
            SELECT
                id,
                full_name AS "fullName",
                username,
                email,
                phone,
                brand_name AS "brandName",
                profile_json AS profile,
                resume_json AS resume
            FROM updated
        ) AS updated_row;
    `;

    const updated = await runPsql(updateSql);
    return updated ? JSON.parse(updated) : null;
}

async function getResumeRemote(username) {
    const sql = `
        SELECT resume_json
        FROM portfolio_users
        WHERE username = ${sqlValue(username)};
    `;
    const resume = await runPsql(sql);
    return resume ? JSON.parse(resume) : null;
}

async function updateResumeRemote(username, resume) {
    const updateSql = `
        UPDATE portfolio_users
        SET
            resume_json = ${sqlJson(resume)},
            updated_at = NOW()
        WHERE username = ${sqlValue(username)}
        RETURNING resume_json;
    `;

    const savedResume = await runPsql(updateSql);
    return savedResume ? JSON.parse(savedResume) : null;
}

function getUserByUsernameLocal(username, includeSecrets = false) {
    const store = readLocalStore();
    const user = store.users.find((entry) => entry.username === username) || null;

    if (!user) {
        return null;
    }

    return includeSecrets ? { ...user } : stripSecrets(user);
}

function createUserLocal({ fullName, username, email, phone, password }) {
    const store = readLocalStore();
    const duplicate = store.users.find((entry) => entry.username === username || entry.email === email);

    if (duplicate) {
        const error = new Error(
            duplicate.username === username
                ? "This username already exists. Please use a different username."
                : "This email already exists. Please use a different email."
        );
        error.statusCode = 409;
        throw error;
    }

    const { salt, hash } = hashPassword(password);
    const user = {
        id: Date.now(),
        fullName,
        username,
        email,
        phone,
        brandName: formatBrandName(fullName),
        profile: null,
        resume: null,
        passwordHash: hash,
        passwordSalt: salt
    };

    store.users.push(user);
    writeLocalStore(store);
    return stripSecrets(user);
}

function updateProfileLocal(username, profile) {
    const store = readLocalStore();
    const user = store.users.find((entry) => entry.username === username);

    if (!user) {
        return null;
    }

    user.profile = profile;
    writeLocalStore(store);
    return stripSecrets(user);
}

function getResumeLocal(username) {
    const user = getUserByUsernameLocal(username, true);
    return user ? user.resume || null : null;
}

function updateResumeLocal(username, resume) {
    const store = readLocalStore();
    const user = store.users.find((entry) => entry.username === username);

    if (!user) {
        return null;
    }

    user.resume = resume;
    writeLocalStore(store);
    return user.resume;
}

async function initializeStorage() {
    ensureLocalStore();

    try {
        await ensureSchemaRemote();
        activeStorage = "postgres";
        storageWarning = "";
        console.log(`PostgreSQL is connected. Using database "${config.pgDatabase}".`);
    } catch (error) {
        activeStorage = "local";
        storageWarning = error.message;
        console.warn(`PostgreSQL unavailable. Falling back to local storage: ${error.message}`);
    }
}

async function getUserByUsername(username, includeSecrets = false) {
    if (activeStorage === "postgres") {
        return getUserByUsernameRemote(username, includeSecrets);
    }

    return getUserByUsernameLocal(username, includeSecrets);
}

async function createUser(data) {
    if (activeStorage === "postgres") {
        return createUserRemote(data);
    }

    return createUserLocal(data);
}

async function updateProfile(username, profile) {
    if (activeStorage === "postgres") {
        return updateProfileRemote(username, profile);
    }

    return updateProfileLocal(username, profile);
}

async function getResume(username) {
    if (activeStorage === "postgres") {
        return getResumeRemote(username);
    }

    return getResumeLocal(username);
}

async function updateResume(username, resume) {
    if (activeStorage === "postgres") {
        return updateResumeRemote(username, resume);
    }

    return updateResumeLocal(username, resume);
}

function serveStaticFile(requestPath, response) {
    const normalizedPath = requestPath === "/" ? "/index.html" : requestPath;
    const filePath = path.resolve(ROOT_DIR, `.${decodeURIComponent(normalizedPath)}`);

    if (!filePath.startsWith(ROOT_DIR)) {
        sendText(response, 403, "Forbidden");
        return;
    }

    fs.readFile(filePath, (error, content) => {
        if (error) {
            sendText(response, 404, "File not found.");
            return;
        }

        const extension = path.extname(filePath).toLowerCase();
        response.writeHead(200, {
            "Content-Type": MIME_TYPES[extension] || "application/octet-stream"
        });
        response.end(content);
    });
}

async function handleApi(request, response, requestUrl) {
    try {
        if (request.method === "GET" && requestUrl.pathname === "/api/health") {
            sendJson(response, 200, {
                ok: true,
                storage: activeStorage,
                database: config.pgDatabase,
                user: config.pgUser,
                warning: storageWarning || null
            });
            return;
        }

        if (request.method === "GET" && requestUrl.pathname === "/api/user") {
            const username = requestUrl.searchParams.get("username");

            if (!username) {
                sendJson(response, 400, { error: "Username is required." });
                return;
            }

            const user = await getUserByUsername(username);
            sendJson(response, 200, { user });
            return;
        }

        if (request.method === "POST" && requestUrl.pathname === "/api/signup") {
            const body = await readRequestBody(request);
            const { fullName, username, email, phone, password } = body;

            if (!fullName || !username || !email || !phone || !password) {
                sendJson(response, 400, { error: "Please fill in all required fields." });
                return;
            }

            const user = await createUser({ fullName, username, email, phone, password });
            sendJson(response, 201, { user });
            return;
        }

        if (request.method === "POST" && requestUrl.pathname === "/api/login") {
            const body = await readRequestBody(request);
            const { username, password } = body;

            if (!username || !password) {
                sendJson(response, 400, { error: "Username and password are required." });
                return;
            }

            const user = await getUserByUsername(username, true);

            if (!user) {
                sendJson(response, 404, { error: "No account found with that username. Please sign up first." });
                return;
            }

            if (!verifyPassword(password, user.passwordSalt, user.passwordHash)) {
                sendJson(response, 401, { error: "Incorrect password. Please try again." });
                return;
            }

            sendJson(response, 200, { user: stripSecrets(user) });
            return;
        }

        if (request.method === "PUT" && requestUrl.pathname === "/api/profile") {
            const body = await readRequestBody(request);
            const { username, profile } = body;

            if (!username || !profile) {
                sendJson(response, 400, { error: "Username and profile are required." });
                return;
            }

            const user = await updateProfile(username, profile);
            sendJson(response, 200, { user });
            return;
        }

        if (request.method === "GET" && requestUrl.pathname === "/api/resume") {
            const username = requestUrl.searchParams.get("username");

            if (!username) {
                sendJson(response, 400, { error: "Username is required." });
                return;
            }

            const resume = await getResume(username);
            sendJson(response, 200, { resume });
            return;
        }

        if (request.method === "PUT" && requestUrl.pathname === "/api/resume") {
            const body = await readRequestBody(request);
            const { username, resume } = body;

            if (!username || !resume) {
                sendJson(response, 400, { error: "Username and resume are required." });
                return;
            }

            const savedResume = await updateResume(username, resume);
            sendJson(response, 200, { resume: savedResume });
            return;
        }

        sendJson(response, 404, { error: "Route not found." });
    } catch (error) {
        sendJson(response, error.statusCode || 500, {
            error: error.message || "Something went wrong."
        });
    }
}

const server = http.createServer(async (request, response) => {
    const requestUrl = new URL(request.url, `http://${request.headers.host}`);

    if (requestUrl.pathname.startsWith("/api/")) {
        await handleApi(request, response, requestUrl);
        return;
    }

    if (request.method !== "GET") {
        sendJson(response, 405, { error: "Method not allowed." });
        return;
    }

    serveStaticFile(requestUrl.pathname, response);
});

server.listen(config.port, async () => {
    console.log(`Portfolio server is running at http://localhost:${config.port}`);
    await initializeStorage();
});
