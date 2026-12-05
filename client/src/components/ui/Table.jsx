import Spinner from "./Spinner.jsx";
import EmptyState from "./EmptyState.jsx";

/*
  Generic data table.
  columns: [{ key: "title", header: "Title", render: (row) => <b>{row.title}</b> }]
  rows:    array of objects, each with a unique `id`
*/
function Table({ columns, rows, isLoading = false, emptyTitle = "No data yet", emptyDescription }) {
  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Spinner label="Loading..." />
      </div>
    );
  }

  if (rows.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-slate-200/70">
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className="px-5 py-3 text-xs font-medium tracking-wide text-ink-500 uppercase"
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200/60">
          {rows.map((row) => (
            <tr key={row.id} className="transition-colors hover:bg-white/50">
              {columns.map((column) => (
                <td key={column.key} className="px-5 py-3.5 text-ink-700">
                  {column.render ? column.render(row) : row[column.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default Table;
