import { now, newId } from "../lib/util.js";

export function createUsersRepo(database) {
  return {
    create({ email, passwordHash, displayName }) {
      const user = {
        id: newId(),
        email: email.toLowerCase(),
        display_name: displayName || email.split("@")[0],
        password_hash: passwordHash,
        created_at: now(),
        updated_at: now()
      };
      database.run(
        `INSERT INTO users (id, email, display_name, password_hash, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        user.id, user.email, user.display_name, user.password_hash,
        user.created_at, user.updated_at
      );
      return user;
    },
    byEmail(email) {
      return database.get("SELECT * FROM users WHERE email = ? COLLATE NOCASE", String(email).toLowerCase());
    },
    byId(id) {
      return database.get("SELECT * FROM users WHERE id = ?", id);
    },
    updatePassword(id, passwordHash) {
      database.run(
        "UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?",
        passwordHash, now(), id
      );
    },
    publicFields(user) {
      if (!user) return null;
      return {
        id: user.id,
        email: user.email,
        displayName: user.display_name,
        createdAt: user.created_at
      };
    }
  };
}

export function createSessionsRepo(database) {
  return {
    create({ userId, tokenHash, userAgent, ip, ttlMs }) {
      const session = {
        id: tokenHash,
        user_id: userId,
        created_at: now(),
        expires_at: now() + ttlMs,
        user_agent: userAgent || null,
        ip: ip || null
      };
      database.run(
        `INSERT INTO sessions (id, user_id, created_at, expires_at, user_agent, ip)
         VALUES (?, ?, ?, ?, ?, ?)`,
        session.id, session.user_id, session.created_at, session.expires_at,
        session.user_agent, session.ip
      );
      return session;
    },
    find(tokenHash) {
      const session = database.get(
        "SELECT * FROM sessions WHERE id = ? AND expires_at > ?",
        tokenHash,
        now()
      );
      return session;
    },
    destroy(tokenHash) {
      database.run("DELETE FROM sessions WHERE id = ?", tokenHash);
    },
    destroyAllForUser(userId) {
      database.run("DELETE FROM sessions WHERE user_id = ?", userId);
    },
    purgeExpired() {
      database.run("DELETE FROM sessions WHERE expires_at <= ?", now());
    }
  };
}

export function createProjectsRepo(database) {
  return {
    create({ userId, name, description }) {
      const project = {
        id: newId(),
        user_id: userId,
        name,
        description: description || "",
        created_at: now(),
        updated_at: now()
      };
      database.run(
        `INSERT INTO projects (id, user_id, name, description, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        project.id, project.user_id, project.name, project.description,
        project.created_at, project.updated_at
      );
      return project;
    },
    byId(id, userId) {
      // Ownership enforced at the query level for every access.
      return database.get(
        "SELECT * FROM projects WHERE id = ? AND user_id = ?",
        id,
        userId
      );
    },
    list(userId) {
      return database.all(
        `SELECT p.*, COUNT(e.id) AS experiment_count
         FROM projects p
         LEFT JOIN experiments e ON e.project_id = p.id
         WHERE p.user_id = ?
         GROUP BY p.id
         ORDER BY p.created_at DESC`,
        userId
      );
    },
    update(id, userId, { name, description }) {
      database.run(
        "UPDATE projects SET name = ?, description = ?, updated_at = ? WHERE id = ? AND user_id = ?",
        name, description, now(), id, userId
      );
      return this.byId(id, userId);
    },
    remove(id, userId) {
      database.run("DELETE FROM projects WHERE id = ? AND user_id = ?", id, userId);
    },
    publicFields(project) {
      if (!project) return null;
      return {
        id: project.id,
        name: project.name,
        description: project.description,
        createdAt: project.created_at,
        updatedAt: project.updated_at,
        experimentCount: project.experiment_count ?? undefined
      };
    }
  };
}

export function createExperimentsRepo(database) {
  const columns = `id, project_id, user_id, variant, scenario, status, result, summary,
    reason, findings_json, violations_json, runs_json, destinations_json, progress_json, options_json,
    error, started_at, finished_at, created_at, updated_at`;

  const toPublic = (row) => {
    if (!row) return null;
    return {
      id: row.id,
      projectId: row.project_id,
      userId: row.user_id,
      variant: row.variant,
      scenario: row.scenario,
      status: row.status,
      result: row.result,
      summary: row.summary,
      reason: row.reason,
      findings: row.findings_json ? JSON.parse(row.findings_json) : [],
      violations: row.violations_json ? JSON.parse(row.violations_json) : [],
      runs: row.runs_json ? JSON.parse(row.runs_json) : [],
      destinations: row.destinations_json ? JSON.parse(row.destinations_json) : [],
      progress: row.progress_json ? JSON.parse(row.progress_json) : null,
      options: row.options_json ? JSON.parse(row.options_json) : {},
      error: row.error,
      startedAt: row.started_at,
      finishedAt: row.finished_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  };

  return {
    create({ projectId, userId, variant, scenario, options }) {
      const experiment = {
        id: newId(),
        project_id: projectId,
        user_id: userId,
        variant,
        scenario,
        status: "queued",
        options_json: JSON.stringify(options || {}),
        created_at: now(),
        updated_at: now()
      };
      database.run(
        `INSERT INTO experiments (id, project_id, user_id, variant, scenario, status,
           options_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        experiment.id, experiment.project_id, experiment.user_id, experiment.variant,
        experiment.scenario, experiment.status, experiment.options_json,
        experiment.created_at, experiment.updated_at
      );
      return this.byId(experiment.id, userId);
    },
    byId(id, userId) {
      return toPublic(
        database.get(`SELECT ${columns} FROM experiments WHERE id = ? AND user_id = ?`, id, userId)
      );
    },
    byIdAnyUser(id) {
      return toPublic(database.get(`SELECT ${columns} FROM experiments WHERE id = ?`, id));
    },
    list(userId, filters = {}) {
      const clauses = ["user_id = ?"];
      const params = [userId];
      if (filters.projectId) {
        clauses.push("project_id = ?");
        params.push(filters.projectId);
      }
      if (filters.status) {
        clauses.push("status = ?");
        params.push(filters.status);
      }
      if (filters.result) {
        clauses.push("result = ?");
        params.push(filters.result);
      }
      if (filters.scenario) {
        clauses.push("scenario = ?");
        params.push(filters.scenario);
      }
      return database
        .all(
          `SELECT ${columns} FROM experiments WHERE ${clauses.join(" AND ")} ORDER BY created_at DESC LIMIT 200`,
          ...params
        )
        .map(toPublic);
    },
    update(id, patch) {
      const allowed = {
        status: "status",
        result: "result",
        summary: "summary",
        reason: "reason",
        error: "error",
        started_at: "started_at",
        finished_at: "finished_at"
      };
      const sets = [];
      const params = [];
      for (const [key, column] of Object.entries(allowed)) {
        if (key in patch) {
          sets.push(`${column} = ?`);
          params.push(patch[key]);
        }
      }
      if (patch.findings !== undefined) {
        sets.push("findings_json = ?");
        params.push(JSON.stringify(patch.findings));
      }
      if (patch.violations !== undefined) {
        sets.push("violations_json = ?");
        params.push(JSON.stringify(patch.violations));
      }
      if (patch.runs !== undefined) {
        sets.push("runs_json = ?");
        params.push(JSON.stringify(patch.runs));
      }
      if (patch.destinations !== undefined) {
        sets.push("destinations_json = ?");
        params.push(JSON.stringify(patch.destinations));
      }
      if (patch.progress !== undefined) {
        sets.push("progress_json = ?");
        params.push(JSON.stringify(patch.progress));
      }
      sets.push("updated_at = ?");
      params.push(now(), id);
      database.run(`UPDATE experiments SET ${sets.join(", ")} WHERE id = ?`, ...params);
    },
    counts(userId) {
      const rows = database.all(
        `SELECT status, result, COUNT(*) AS count FROM experiments
         WHERE user_id = ? AND status = 'completed'
         GROUP BY status, result`,
        userId
      );
      const byResult = { PASS: 0, FAIL: 0, "CANNOT DECIDE": 0 };
      let total = 0;
      for (const row of rows) {
        total += row.count;
        if (row.result in byResult) byResult[row.result] += row.count;
      }
      return { total, byResult };
    },
    scenarioBreakdown(userId) {
      return database.all(
        `SELECT scenario, variant, COUNT(*) AS count,
           SUM(CASE WHEN result = 'FAIL' THEN 1 ELSE 0 END) AS fail_count,
           SUM(CASE WHEN result = 'PASS' THEN 1 ELSE 0 END) AS pass_count
         FROM experiments
         WHERE user_id = ? AND status = 'completed'
         GROUP BY scenario, variant
         ORDER BY count DESC`,
        userId
      );
    },
    recent(userId, limit = 6) {
      return database
        .all(
          `SELECT ${columns} FROM experiments WHERE user_id = ? ORDER BY created_at DESC LIMIT ?`,
          userId,
          limit
        )
        .map(toPublic);
    },
    resetRunning() {
      // Called at startup: experiments interrupted by a restart can no longer
      // finish, so they are marked failed instead of polling forever.
      database.run(
        `UPDATE experiments
         SET status = 'failed', error = 'Interrupted by server restart.', updated_at = ?
         WHERE status IN ('queued', 'running')`,
        now()
      );
    }
  };
}
