import { insertTemplate } from '../../engine/templates/insertTemplate'
import { TEMPLATES } from '../../engine/templates/templates'
import { CloseIcon } from '../icons'
import dialogStyles from '../Dialogs/Dialog.module.css'
import styles from './Templates.module.css'

interface TemplatesDialogContentProps {
  onClose: () => void
}

/** A template is inserted additively into the current drawing, never a destructive "start over" —
 * see `engine/templates/insertTemplate.ts`. */
export const TemplatesDialogContent = ({ onClose }: TemplatesDialogContentProps) => {
  const handleInsert = (templateId: string) => {
    const template = TEMPLATES.find((t) => t.id === templateId)
    if (!template) return
    insertTemplate(template)
    onClose()
  }

  return (
    <>
      <div className={dialogStyles.header}>
        <h2 className={dialogStyles.title}>Templates</h2>
        <button type="button" className={dialogStyles.closeButton} onClick={onClose} aria-label="Close">
          <CloseIcon />
        </button>
      </div>
      <p className={dialogStyles.body}>Adds starter content to the current drawing — nothing existing is removed.</p>
      <div className={styles.grid}>
        {TEMPLATES.map((template) => (
          <button key={template.id} type="button" className={styles.card} onClick={() => handleInsert(template.id)}>
            <span className={styles.cardTitle}>{template.label}</span>
            <span className={styles.cardDescription}>{template.description}</span>
          </button>
        ))}
      </div>
    </>
  )
}
