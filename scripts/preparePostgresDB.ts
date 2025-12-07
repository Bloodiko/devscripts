import { SQL, } from "bun";
import { parseArgs } from "util"

function checkEnv(variable: string) {
  if (!process.env[variable]) {
    throw new Error(`Environment variable ${variable} is not set`);
  }
}

async function main() {
  checkEnv("POSTGRES_CONNECTION_STRING");
  const POSTGRES_CONNECTION_STRING = process.env.POSTGRES_CONNECTION_STRING!;

  const randomPassForDBUser = await crypto.subtle.digest("SHA-256", crypto.getRandomValues(new Uint8Array(16))).then(hashBuffer => {
    return new Uint8Array(hashBuffer).toHex();
  });

  // parse flags for db creation
  const args = parseArgs({
    args: Bun.argv,
    options: {
      database: { type: "string", default: "unset" },
      createUser: { type: "boolean", default: true },
      user: { type: "string", default: "unset" },
      password: { type: "string", default: randomPassForDBUser }
    },
    strict: true,
    allowPositionals: true,
  });

  args.values.database = args.values.database === "unset" ? prompt("Enter database name: ", "unset") as string : args.values.database;
  args.values.user = args.values.user === "unset" ? prompt(`Enter database user name (or leave user as database name): `, args.values.database) as string : args.values.user;

  if (args.values.database === "unset" || args.values.user === "unset") {
    throw new Error("Database name and user name must be provided. Use --database and --user flags or provide them via prompt.");
  }

  console.log(`creating db using database name: ${args.values.database}`);

  const db = new SQL(POSTGRES_CONNECTION_STRING);
  const dbCreated = await db`CREATE DATABASE ${db(args.values.database)}`.then(() => true, error => {
    console.error(`Error creating database '${args.values.database}':`, error);
    return false;
  });
  console.log(`Database '${args.values.database}' created successfully: ${dbCreated}`);

  if (args.values.createUser) {
    console.log(`creating user: ${db(args.values.user)} with password: ${db(args.values.password)}`);

    const userCreated = await db`CREATE ROLE ${db(args.values.user)} WITH PASSWORD '${db(args.values.password)}';`.then(() => true, error => {
      console.error(`Error creating user '${args.values.user}':`, error);
      return false;
    });
    console.log(`User '${args.values.user}' created successfully: ${userCreated}`);
    const privilegesGranted = await db`GRANT ALL PRIVILEGES ON DATABASE ${db(args.values.database)} TO ${db(args.values.user)};`.then(() => true, error => {
      console.error(`Error granting privileges on database '${args.values.database}' to user '${args.values.user}':`, error);
      return false;
    });
    console.log(`Granted all privileges on database '${args.values.database}' to user '${args.values.user}': ${privilegesGranted}`);

    if (userCreated && privilegesGranted) {
      console.log(`User '${args.values.user}' created successfully with password: '${args.values.password}'`);
    }
  }
  await db.end();
}

await main();
