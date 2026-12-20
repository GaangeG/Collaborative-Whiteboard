require('dotenv').config();
const db = require('./config/db');

async function runConnectionTest() {
  console.log('Testing MongoDB connection...');

  db.initDB();
  const result = await db.connectMongoDB();

  if (result.ok) {
    console.log('MongoDB connection successful.');
    console.log(`Host: ${result.host}`);
    console.log(`Database: ${result.dbName}`);
    console.log(`Records: ${db.getUsers().length} users, ${db.getAllBoards().length} boards`);
    await db.closeDB();
    process.exit(0);
  } else {
    console.error(`MongoDB connection failed: ${result.message}`);
    await db.closeDB();
    process.exit(1);
  }
}

runConnectionTest();
