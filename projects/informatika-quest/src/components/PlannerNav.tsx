import { CalendarDays, ListTodo, Timer } from 'lucide-react'
import { NavLink } from 'react-router-dom'
export default function PlannerNav() { return <nav className="planner-nav" aria-label="Жоспарлау бөлімдері">{[['/planner', 'Жоспар', ListTodo], ['/calendar', 'Күнтізбе', CalendarDays], ['/focus', 'Фокус', Timer]].map(([to, label, Icon]) => { const ItemIcon = Icon as typeof Timer; return <NavLink to={to as string} key={to as string}><ItemIcon size={16}/>{label as string}</NavLink> })}</nav> }
