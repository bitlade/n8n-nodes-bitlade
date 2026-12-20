const fs = require('fs');
const path = require('path');
for (const dir of ['nodes', 'credentials']) {
	const walk = (d) => {
		for (const f of fs.readdirSync(d)) {
			const p = path.join(d, f);
			if (fs.statSync(p).isDirectory()) walk(p);
			else if (/\.(svg|png)$/.test(f)) {
				const out = path.join('dist', p);
				fs.mkdirSync(path.dirname(out), { recursive: true });
				fs.copyFileSync(p, out);
			}
		}
	};
	walk(dir);
}
