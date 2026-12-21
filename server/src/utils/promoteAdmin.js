import { connectDB, disconnectDB } from '../config/db.js';
import { User } from '../models/User.js';

const emailArg = process.argv[2]?.trim().toLowerCase();

if (!emailArg) {
  console.error('Usage: node src/utils/promoteAdmin.js <user-email>');
  process.exit(1);
}

const run = async () => {
  const connected = await connectDB();
  if (!connected) {
    process.exit(1);
  }

  const user = await User.findOneAndUpdate(
    { email: emailArg },
    { role: 'admin' },
    { returnDocument: 'after' }
  );

  if (!user) {
    console.error(`❌ No user found with email: ${emailArg}`);
    process.exitCode = 1;
  } else {
    console.log(`✅ Promoted ${user.email} to role: ${user.role}`);
  }

  await disconnectDB();
};

run().catch(async (err) => {
  console.error('❌ Failed to promote admin:', err.message);
  await disconnectDB();
  process.exit(1);
});
