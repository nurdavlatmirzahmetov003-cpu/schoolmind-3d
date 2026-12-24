CREATE TABLE student_profiles (
  student_no INTEGER PRIMARY KEY REFERENCES students(student_no),
  full_name TEXT NOT NULL,
  parent_name TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE role_accounts (
  username TEXT PRIMARY KEY,
  role TEXT NOT NULL CHECK(role IN ('parent', 'teacher', 'admin')),
  student_no INTEGER REFERENCES students(student_no),
  salt TEXT NOT NULL,
  digest TEXT NOT NULL,
  CHECK((role = 'parent' AND student_no IS NOT NULL) OR (role <> 'parent' AND student_no IS NULL))
);
--> statement-breakpoint
CREATE UNIQUE INDEX one_parent_per_student ON role_accounts(student_no) WHERE role = 'parent';
