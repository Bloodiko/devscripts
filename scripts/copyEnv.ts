

async function main() {
  const envFile = Bun.file(".env");
  
  if (await envFile.exists()) {
    console.log(".env file already exists. Skipping creation.");
    return; // .env already exists, do nothing
  }

  const templateFile = Bun.file(".env.template");
  Bun.write(".env", templateFile);
}

await main();
