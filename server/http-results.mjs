// Special handler results understood by http.mjs.
//  - FileResult: a binary download (PDF, etc.) sent with Content-Disposition instead of the JSON envelope.
//  - AfterCommit: work that must run after the request transaction commits, such as rendering a PDF, so slow
//    work never holds the single database connection. `run(db)` may open its own transactions and return data
//    or a FileResult.
export class FileResult {
  constructor({ body, type, filename }) { Object.assign(this, { body, type, filename }); }
}
export class AfterCommit {
  constructor(run) { this.run = run; }
}
