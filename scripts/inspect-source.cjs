const fs = require('fs');
for (const name of ['home', 'contact', 'project']) {
  const html = fs.readFileSync(`research/original-${name}.html`, 'utf8');
  const urls = [...new Set(html.match(/https?:[^\s"'<>]+?\.(?:jpg|jpeg|png|webp|svg|mp4|pdf)/gi))];
  console.log(name, JSON.stringify(urls, null, 2));
  const text = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,'').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/\s+/g,' ');
  console.log(text.slice(0, name === 'project' ? 16000 : 7000));
}
