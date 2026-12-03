// 1.2.39, design step 3 (user, 12/3: "Ok to build as recommended"): the asset is chosen once, in the asset list at the top
// of the page, whose first choice is All assets. The page says which it is showing; the second switch under each title is gone.
export default function ShowingLine({ all, name, count = null, testId = "showing-line", className = "" }) {
  return (
    <p className={`text-xs text-gray-600 ${className}`} data-testid={testId} data-all={all ? "true" : "false"}>
      Showing <b className="font-semibold text-gray-900">{all ? (count != null ? `all ${count} asset${count === 1 ? "" : "s"}` : "all assets") : name || "this asset"}</b>.{" "}
      {all ? "Choose an asset in the list above to work on one." : "Choose All assets in the list above for the whole portfolio."}
    </p>
  );
}
