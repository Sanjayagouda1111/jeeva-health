const bcrypt = require('bcryptjs');

// The actual hash from your database for admin
const adminHash = '$2b$10$5VTNOSmwRQJ6Y5USME/AaueyntRVAZO8J9v594bJu6XLP7gM..nv6';
const testPassword = 'admin123';

console.log('Testing bcrypt compare...');
console.log('Hash:', adminHash);
console.log('Password:', testPassword);

bcrypt.compare(testPassword, adminHash, (err, result) => {
  if (err) {
    console.error('Error:', err);
  } else {
    console.log('Result:', result);
    if (result) {
      console.log('✅ Password matches!');
    } else {
      console.log('❌ Password does NOT match!');
      
      // Try to generate a new hash to see what it should look like
      bcrypt.hash(testPassword, 10, (err, newHash) => {
        console.log('New hash for same password:', newHash);
      });
    }
  }
});
