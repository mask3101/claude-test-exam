# Claude exam simulator

Practice exams for two Claude certifications: Architect Professional (CCAR-P) and Developer Foundations (CCDV-F). There are three exams per certificate, with 70 questions each.

The questions are original and written for practice. They are not taken from the real exam, and this is not an Anthropic product.

## Folders

- `docs/` is the website: plain HTML, CSS and JavaScript. GitHub Pages serves this folder.
- `src/` holds the questions, one text file per exam.
- `build.mjs` turns `src/*.txt` into `docs/*.json`. It needs Node 18 or later and has no dependencies.

## Run it on your computer

```sh
node build.mjs
npx serve docs
```

Opening `index.html` directly from the disk doesn't work, because browsers block loading the question files that way.

## Put it online with GitHub Pages

1. Push this folder to a repository. On GitHub's free plan it has to be public.
2. Open **Settings > Pages**.
3. Choose to deploy from a branch, then `main` and the `/docs` folder, and save.

The first deployment can take up to 10 minutes. The page is then at `https://<user>.github.io/<repository>/`.

## Edit a question

Change it in `src/`, run `node build.mjs`, then commit and push. Don't edit the JSON files in `docs/`, because the next build overwrites them.

Keep the questions in the same order. Saved attempts refer to a question by its position in the file.

## Add an exam

1. Create `src/architect-4.txt` or `src/developer-4.txt`.
2. Run `node build.mjs`. It stops at a badly formed question and warns if the mix of topics differs from the real exam.
3. In `docs/app.js`, add the number to that certificate's list: `exams: [1, 2, 3, 4]`.
4. Commit and push.

### Question format

```
@3
A tool returns this result. What should be done first?
| {"status": "error"}
+ The right answer || Why it is right
- A wrong answer || Why it is wrong
- A wrong answer || Why it is wrong
- A wrong answer || Why it is wrong
```

- `@3` is the topic number.
- Lines that start with `| ` are shown as code.
- For a question with two right answers, write "TWO" in the question and give two `+` options and three `-` options.
- The page shuffles the options.

| Topic | Architect | Questions | Developer | Questions |
|---|---|---|---|---|
| 1 | Solution design and architecture | 13 | Agents and workflows | 12 |
| 2 | Models, prompting and context | 9 | Applications and integration | 14 |
| 3 | Integration | 15 | Claude Code | 6 |
| 4 | Evaluation, testing and optimization | 12 | Eval, testing and debugging | 7 |
| 5 | Governance, safety and risk | 11 | Model selection and optimization | 8 |
| 6 | Stakeholders and lifecycle | 5 | Prompt and context engineering | 10 |
| 7 | Developer productivity | 5 | Security and safety | 6 |
| 8 | | | Tools and MCP | 7 |
