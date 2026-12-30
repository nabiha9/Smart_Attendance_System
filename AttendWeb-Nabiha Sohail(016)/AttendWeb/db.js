const Database=require('better-sqlite3'),fs=require('fs'),crypto=require('crypto');
const db=new Database(__dirname+'/attend.db');db.pragma('foreign_keys = ON');
db.exec(fs.readFileSync(__dirname+'/schema.sql','utf8'));
if(!db.prepare("SELECT 1 FROM pragma_table_info('sessions') WHERE name='started_at'").get()){db.exec("ALTER TABLE sessions ADD COLUMN started_at TEXT");db.exec("UPDATE sessions SET started_at=COALESCE(closed_at,datetime('now'))")}
db.hash=p=>{const s=crypto.randomBytes(8).toString('hex');return s+':'+crypto.scryptSync(p,s,32).toString('hex')};
db.verify=(p,h)=>{const[s,k]=h.split(':');return crypto.scryptSync(p,s,32).toString('hex')===k};
if(!db.prepare('SELECT COUNT(*) n FROM users').get().n)require('./seed')(db);
module.exports=db;
