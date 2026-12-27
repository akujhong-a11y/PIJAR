import { AccountMenu } from "./account-menu";

export function WorkspaceTopbar({
  title,
  accountName,
}: {
  title: string;
  accountName: string;
}) {
  return (
    <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-3 border-b border-border px-4 py-1.5 sm:px-6 lg:px-8">
      <p className="text-sm font-bold">{title}</p>
      <AccountMenu name={accountName} />
    </div>
  );
}
