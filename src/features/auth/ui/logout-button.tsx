type LogoutButtonProps = {
  action: () => Promise<void>;
  className: string;
  children: React.ReactNode;
};

export function LogoutButton({ action, className, children }: Readonly<LogoutButtonProps>) {
  return (
    <form action={action}>
      <button type="submit" className={className}>
        {children}
      </button>
    </form>
  );
}
