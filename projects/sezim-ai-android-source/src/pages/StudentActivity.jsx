// Оқушының оқу белсенділігі мен көріну бақылауы беті (#/activity)
import RoleActivityView from '../components/RoleActivityView'
import { PageBackBar } from '../components/AyalaDashboardKit'

export default function StudentActivity() {
  return (
    <div className="max-w-[1120px] mx-auto space-y-4 pb-12">
      <PageBackBar
        backHref="#/home"
        backLabel="Басты бет"
        title="Оқу белсенділігім"
        subtitle="Сабақ тарихы, көңіл күй құпиялылығы және бөлісу бақылауы"
      />
      <RoleActivityView role="student" />
    </div>
  )
}
