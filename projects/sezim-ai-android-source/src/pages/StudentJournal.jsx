// Оқушының жеке Баға журналы (#/journal)
import RoleGradeJournal from '../components/RoleGradeJournal'
import { PageBackBar } from '../components/AyalaDashboardKit'
import { uiSound } from '../lib/fx'

export default function StudentJournal() {
  return (
    <div className="max-w-[1120px] mx-auto space-y-4 pb-12">
      <PageBackBar
        backHref="#/home"
        backLabel="Басты бет"
        title="Бағаларым"
        subtitle="Тек мұғалім жариялаған ресми бағалар мен критерий пікірлері"
        right={(
          <a href="#/activity" onClick={() => uiSound('tap')} className="btn btn-soft btn-sm">
            Оқу белсенділігім →
          </a>
        )}
      />
      <RoleGradeJournal role="student" />
    </div>
  )
}
