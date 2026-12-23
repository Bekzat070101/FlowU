import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { openDatabase, inTransaction } from "../sqlite.mjs";

const command = process.argv[2];
const email = (process.argv[3] || "").trim().toLowerCase();
if (command !== "seed-demo" && (command !== "make-admin" || !/^[a-z0-9][a-z0-9._-]{0,62}@stu\.pku\.edu\.cn$/.test(email))) {
  console.error("请运行 npm run seed-demo，或运行 npm run make-admin -- 学号@stu.pku.edu.cn。");
  process.exit(1);
}

const database = openDatabase();
try {
  if (command === "seed-demo") {
    const posts = JSON.parse(readFileSync(new URL("./demo-posts.json", import.meta.url), "utf8"));
    const seeded = inTransaction(database, () => {
      const admin = database.prepare("SELECT id FROM accounts WHERE is_admin=1 AND password_hash IS NOT NULL ORDER BY created_at,id LIMIT 1").get();
      const ownerId = admin?.id || "flowu-demo-publisher";
      if (!admin) {
        database.prepare("INSERT INTO accounts (id,email,created_at) VALUES (?,?,?) ON CONFLICT(id) DO NOTHING")
          .run(ownerId, "demo-publisher@demo.invalid", Date.now());
        database.prepare(`INSERT INTO account_profiles (account_id,display_name,campus,bio,show_campus)
          VALUES (?,?,'','',0) ON CONFLICT(account_id) DO NOTHING`).run(ownerId, "FlowU 演示发布者");
      }
      const insert = database.prepare(`INSERT INTO posts
        (id,author_id,kind,title,description,campus,amount_cents,created_at,demo_key,demo_photo,demo_status,demo_schedule)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(demo_key) DO NOTHING`);
      const now = Date.now();
      return posts.reduce((count, post, index) => count + insert.run(randomUUID(),ownerId,post.kind,post.title,post.description,
        post.campus,post.amount_cents,now-index,post.demo_key,post.demo_photo,post.demo_status,post.demo_schedule).changes, 0);
    });
    console.log(`已补入 ${seeded} 条示例帖子。`);
  } else {
    const changed = inTransaction(database, () => {
      const account = database.prepare("SELECT id FROM accounts WHERE email=? AND password_hash IS NOT NULL").get(email);
      if (!account) throw new Error("请先在新站用这个北大学生邮箱完成验证并设置密码。");
      database.prepare("UPDATE accounts SET is_admin=1 WHERE id=?").run(account.id);
      return database.prepare("UPDATE posts SET author_id=? WHERE demo_key IS NOT NULL AND author_id='flowu-demo-publisher'").run(account.id).changes;
    });
    console.log(`管理员已设置，已认领 ${changed} 条由演示发布者创建的示例帖子。`);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  database.close();
}
