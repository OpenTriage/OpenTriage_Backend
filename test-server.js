const http = require('http');
const s = http.createServer();
s.listen(0, '127.0.0.1', () => {
  console.log('Listening on', s.address());
  process.exit(0);
});
s.on('error', (err) => {
  console.error('Listen error:', err);
  process.exit(1);
});
