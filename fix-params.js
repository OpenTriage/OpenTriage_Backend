const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, 'src/controllers');
const files = fs.readdirSync(dir).filter(f => f.endsWith('.ts'));

for (const file of files) {
  const filepath = path.join(dir, file);
  let content = fs.readFileSync(filepath, 'utf8');
  
  // Replace req.params.SOMETHING with req.params.SOMETHING as string
  // if it's not already followed by " as string"
  const newContent = content.replace(/req\.params\.([a-zA-Z0-9_]+)(?!\s*as\s+string)/g, 'req.params.$1 as string');
  
  if (content !== newContent) {
    fs.writeFileSync(filepath, newContent, 'utf8');
    console.log('Fixed', file);
  }
}
