import { cn } from "@/shared/lib/utils";

type PageProps = {
  title: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
};

export function Page({ title, actions, children, className }: PageProps) {
  return (
    <div className={cn("mx-auto flex w-full max-w-5xl flex-col gap-6 p-4", className)}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl">{title}</h1>
        {actions}
      </div>
      {children}
    </div>
  );
}
