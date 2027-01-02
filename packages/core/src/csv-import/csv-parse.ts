export interface CsvParseIssue {
  readonly line: number;
  readonly column: number;
  readonly code: string;
  readonly message: string;
}

export interface CsvCell {
  readonly value: string;
  readonly line: number;
  readonly column: number;
}

export interface CsvRecord {
  readonly line: number;
  readonly cells: readonly CsvCell[];
}

export interface CsvTable {
  readonly records: readonly CsvRecord[];
  readonly issues: readonly CsvParseIssue[];
}

const stripBom = (text: string): string => (text.charCodeAt(0) === 0xfeff ? text.slice(1) : text);

/** RFC 4180 table parser. Does not convert cell types. */
export const parseCsvTable = (input: string, delimiter: string): CsvTable => {
  const issues: CsvParseIssue[] = [];
  if (delimiter.length !== 1) {
    return {
      records: [],
      issues: [
        {
          line: 1,
          column: 1,
          code: "delimiter",
          message: "Delimiter must be a single character",
        },
      ],
    };
  }

  const text = stripBom(input);
  const records: CsvRecord[] = [];
  let line = 1;
  let column = 1;
  let recordLine = 1;
  let field = "";
  let fieldLine = 1;
  let fieldColumn = 1;
  let cells: CsvCell[] = [];
  let inQuotes = false;
  let i = 0;

  const pushCell = () => {
    cells.push({ value: field, line: fieldLine, column: fieldColumn });
    field = "";
    column += 1;
    fieldLine = line;
    fieldColumn = column;
  };

  const pushRecord = () => {
    pushCell();
    const empty = cells.length === 1 && cells[0]!.value === "" && records.length > 0;
    if (!empty) {
      records.push({ line: recordLine, cells });
    }
    cells = [];
    column = 1;
    recordLine = line;
    fieldLine = line;
    fieldColumn = 1;
  };

  while (i < text.length) {
    const char = text[i]!;
    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i += 1;
        continue;
      }
      if (char === "\n") {
        field += "\n";
        line += 1;
        i += 1;
        continue;
      }
      if (char === "\r") {
        i += 1;
        continue;
      }
      field += char;
      i += 1;
      continue;
    }

    if (char === '"') {
      if (field.length > 0) {
        issues.push({
          line,
          column,
          code: "quote",
          message: "Unexpected quote inside an unquoted field",
        });
      }
      inQuotes = true;
      i += 1;
      continue;
    }
    if (char === delimiter) {
      pushCell();
      i += 1;
      continue;
    }
    if (char === "\n") {
      line += 1;
      pushRecord();
      i += 1;
      continue;
    }
    if (char === "\r") {
      i += 1;
      continue;
    }
    field += char;
    i += 1;
  }

  if (inQuotes) {
    issues.push({
      line: fieldLine,
      column: fieldColumn,
      code: "quote",
      message: "Unclosed quoted field",
    });
  }
  if (field.length > 0 || cells.length > 0) {
    pushRecord();
  }

  return { records, issues };
};
