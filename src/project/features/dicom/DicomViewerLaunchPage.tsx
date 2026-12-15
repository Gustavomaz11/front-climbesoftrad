import { Navigate, useLocation, useParams } from 'react-router-dom'

// Keep old bookmarks and their company, unit and comparison parameters usable.
export const DicomViewerLaunchPage = () => {
  const { examId } = useParams()
  const { search } = useLocation()
  return <Navigate replace to={{ pathname: `/images/${examId}`, search }} />
}
