import PageHeader from "./components/PageHeader";
import PreferenceControls from "./components/PreferenceControls";
import TaskList from "./components/TaskList";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-10 sm:py-16">
      <div className="mb-6 flex justify-end">
        <PreferenceControls />
      </div>
      <PageHeader />
      <TaskList />
    </main>
  );
}
