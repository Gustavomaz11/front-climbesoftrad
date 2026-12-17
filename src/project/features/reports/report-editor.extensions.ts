import Image from '@tiptap/extension-image'
import TextAlign from '@tiptap/extension-text-align'
import { Color } from '@tiptap/extension-color'
import { TextStyle } from '@tiptap/extension-text-style'
import StarterKit from '@tiptap/starter-kit'
import { ReactNodeViewRenderer } from '@tiptap/react'
import { ReportImage } from './components/ReportImage'
import { imageWidth } from './report-images'

const StoredImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      widthPercent: {
        default: null,
        parseHTML: element => Number(element.getAttribute('data-width-percent')) || null,
        renderHTML: ({ widthPercent }) => {
          if (!Number.isFinite(widthPercent) || widthPercent <= 0) return {}
          const width = imageWidth(widthPercent)
          return { 'data-width-percent': width, style: 'width: ' + width + '%' }
        },
      },
      storageKey: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-storage-key'),
        renderHTML: (attributes) =>
          attributes.storageKey ? { 'data-storage-key': String(attributes.storageKey) } : {},
      },
    }
  },
})

const DraftImage = StoredImage.extend({
  addNodeView() { return ReactNodeViewRenderer(ReportImage) },
  // A pasted URL or Markdown image is not an uploaded report attachment.
  addInputRules() { return [] },
  parseHTML() { return [{ tag: 'img[data-storage-key][src]' }] },
})

const textExtensions = [
  StarterKit.configure({
    heading: { levels: [1, 2, 3] },
    link: { openOnClick: false },
  }),
  TextStyle,
  Color,
  TextAlign.configure({ types: ['heading', 'paragraph'] }),
]

export const reportEditorExtensions = [...textExtensions, StoredImage]
export const reportDraftExtensions = [...textExtensions, DraftImage]
