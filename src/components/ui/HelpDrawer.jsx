import { Link } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { SCREENS } from '../../constants/navigation'
import { FLOWS, TIPS } from '../../constants/guide'
import { ROLE_LABEL } from '../../constants/roles'
import { selectRole } from '../../features/auth/authSlice'
import { Drawer } from './Drawer'

// Hướng dẫn của một màn: màn này làm gì + mẹo + luồng làm việc của vai trò (bấm để chuyển màn)
export function HelpDrawer({ screen, intro, onClose }) {
  const role = useSelector(selectRole)
  const flow = (FLOWS[role] || []).filter(([k]) => SCREENS[k]?.roles.includes(role))
  const tips = TIPS[screen] || []

  return (
    <Drawer title="Hướng dẫn" onClose={onClose}>
      <section>
        <h3>{SCREENS[screen].title}</h3>
        {intro && <p>{intro}</p>}
        {tips.length > 0 && (
          <ul>
            {tips.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        )}
      </section>

      {flow.length > 0 && (
        <section>
          <h3>Luồng làm việc · {ROLE_LABEL[role]}</h3>
          <ol className="flow">
            {flow.map(([k, text], i) => (
              <li key={k} className={k === screen ? 'on' : ''}>
                <span className="n">{i + 1}</span>
                <span>
                  <Link to={SCREENS[k].path} onClick={onClose}>
                    {SCREENS[k].title}
                  </Link>
                  <br />
                  <span className="muted">{text}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </Drawer>
  )
}
