// 1.2.39, design step 3 (user, 12/3: "Ok to build as recommended"; mockup D): an empty page says what to do, with the
// buttons that start the work here. `actions`: [{ label, onClick, primary, upload }]. An upload button keeps the dashed
// blue look of every upload in the app and its label is "Upload <document name>" (1.2.26).
export default function EmptyStart({ title, children = null, actions = [], testId = "empty-start" }) {
  const shown = actions.filter(Boolean);
  return (
    <div className="rounded-xl border border-dashed border-gray-300 px-4 py-6 text-center" data-testid={testId}>
      <p className="text-sm font-semibold text-gray-900" data-testid={`${testId}-title`}>{title}</p>
      {children && <p className="mx-auto mt-1 max-w-md text-[13px] text-gray-600">{children}</p>}
      {shown.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2" data-edit data-testid={`${testId}-actions`}>
          {shown.map((a) => (
            <button key={a.label} type="button" onClick={a.onClick}
              className={a.upload ? "upload-btn rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-medium text-blue-700" : a.primary ? "rounded-lg border border-blue-600 bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700" : "rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"}>
              {a.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
