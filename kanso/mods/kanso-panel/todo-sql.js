import { localAddress, q } from "./kdb.js";
import { foldsCase } from "./platform-paths.js";
import { platformKnown } from "./platform-host.js";

const LAST = "max(coalesce(done_at, started_at, created))";
const PLAN = `place, "by", session`;

const stepsOn = (machine, terminals) => {
  const folder = "rtrim(coalesce(projects.folder, todos.folder), '/')";
  const running = terminals.map((k) => [localAddress(k.address, machine), k.created_ms])
    .filter(([address]) => address != null)
    .map(([address, since]) => `(${q(address)}, ${since == null ? "NULL" : Math.round(since)})`);
  return [
    `WITH running(address, since) AS (VALUES ${["(NULL, NULL)", ...running].join(", ")}),`,
    `steps AS (SELECT todos.*, todos.rowid AS nth, ${machine ? q(machine) : "''"} AS "on",`,
    `${machine ? q(machine) : "coalesce(projects.machine, '')"} || ':' || ${foldsCase(platformKnown(machine || null)) ? `lower(${folder})` : folder} AS place,`,
    "coalesce(todos.by, '') <> '' AND (running.address IS NULL OR CASE WHEN todos.by_since IS NOT NULL AND running.since IS NOT NULL",
    "THEN todos.by_since <> running.since ELSE todos.created / 1000 < coalesce(running.since, 0) / 1000 END) AS gone",
    "FROM todos LEFT JOIN projects ON projects.id = todos.project LEFT JOIN running ON running.address = todos.by",
    `WHERE CASE WHEN projects.id IS NULL THEN todos.project = '' AND coalesce(todos.folder, '') <> '' ELSE projects.removed IS NULL${machine ? " AND projects.machine = ''" : ""} END)`,
  ].join(" ");
};

const endedOn = (machine, terminals) => [
  `${stepsOn(machine, terminals)},`,
  `known AS (SELECT DISTINCT place, "by", by_since FROM steps WHERE gone AND by_since IS NOT NULL),`,
  "ended AS (SELECT steps.*, coalesce(by_since, (SELECT max(known.by_since) FROM known WHERE known.place = steps.place",
  `AND known."by" = steps."by" AND known.by_since / 1000 <= steps.created / 1000)) AS session FROM steps WHERE gone),`,
  `planned AS (SELECT *, first_value(id) OVER plan AS plan, first_value(text) OVER plan AS subject,`,
  `first_value(by_name) OVER (PARTITION BY ${PLAN} ORDER BY coalesce(by_name, '') = '', created, nth) AS agent`,
  `FROM ended WINDOW plan AS (PARTITION BY ${PLAN} ORDER BY created, nth))`,
].join(" ");

export const currentSteps = (machine, terminals) => [`${stepsOn(machine, terminals)} SELECT * FROM steps WHERE NOT gone ORDER BY nth;`];

export const endedPlans = (machine, terminals) => [[
  `${endedOn(machine, terminals)} SELECT plan AS id, "on", place, "by", subject, agent, count(*) AS total, count(done_at) AS done, ${LAST} AS last`,
  `FROM planned GROUP BY plan ORDER BY max(done_at IS NULL AND started_at IS NOT NULL) DESC, last DESC;`,
].join(" ")];

export const endedSteps = (machine, terminals, plans) => [
  `${endedOn(machine, terminals)} SELECT * FROM planned WHERE plan IN (${plans.map(q).join(", ")}) ORDER BY created, nth;`,
];
