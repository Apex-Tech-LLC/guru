import { Bar, Button } from '../../parts'
import { goTo, hrefOf, type ScreenProps } from '../../router'
import { useApp } from '../../state/store'
import { openSheet } from '../../lib/sheet'
export default function People({ route }: ScreenProps<'people'>) {
  const data = useApp()
  return <><Bar title="People" back={route.id ? { label: 'Back to People', onClick: () => goTo({ name: 'people', id: null }) } : undefined} /><div className="g-view">
    <p>{route.id ? "This person's page is being prepared." : 'Your people will be here.'}</p>
    {!route.id && <ul className="g-standin-people">{data.people.map(person => <li key={person.id}><a href={hrefOf({ name: 'people', id: person.id })}>{person.name}</a></li>)}</ul>}
    <Button kind="quiet" onClick={() => openSheet('person', route.id)}>Add or edit a person</Button>
  </div></>
}
