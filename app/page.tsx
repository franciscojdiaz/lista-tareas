import TaskList from "./components/TaskList";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-10 sm:py-16">
      <header className="mb-8">
        <h1 className="text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
          Lista de Tareas
        </h1>
        <p className="mt-2 text-zinc-600 dark:text-zinc-400">
          Crea, completa, edita y elimina tus tareas.
        </p>
      </header>
      <TaskList />
    </main>
  );
}
