# SnapBlog Development Instructions

## Project architecture

- Frontend: React, Vite, JavaScript and SCSS
- Backend: Node.js and Express 5, using ES Modules
- Database: MySQL on Amazon RDS
- Frontend hosting: Amazon S3 Static Website Hosting
- Backend hosting: Amazon EC2
- Image storage: Private Amazon S3 bucket
- Security: IAM, VPC and Security Groups
- Monitoring: Amazon CloudWatch
- CI/CD: GitHub Actions in a later phase

Use a simple modular monolithic architecture. Do not introduce microservices, Docker, Kubernetes, Redis, TypeScript or unnecessary architectural abstractions.

## General development rules

- Write all source code, comments, filenames and website text in English.
- Communicate with the user in Russian.
- Keep code clean, modular and maintainable.
- Keep implementations beginner-friendly.
- Avoid unnecessary abstractions and dependencies.
- Never hardcode credentials, passwords or API keys.
- Never execute AWS commands, create cloud resources or deploy anything without explicit permission.
- Never commit or push changes without permission.
- Work only on the current assigned task.
- Do not modify files unrelated to the current task.
