import { all, fork } from 'redux-saga/effects'
import authSaga from '../features/auth/authSaga'
import liveSaga from '../features/live/liveSaga'
import { resourceSaga } from './resources'
import { commandSaga } from './commands'

// Mỗi feature khai báo resource và lệnh của mình ở đây
import '../features/auth/authResources'
import '../features/live/liveResources'
import '../features/tasks/taskResources'
import '../features/dispatch/dispatchResources'
import '../features/users/userResources'
import '../features/trips/tripResources'
import '../features/incidents/incidentResources'
import '../features/history/historyResources'
import '../features/charging/chargingResources'
import '../features/schedules/scheduleResources'
import '../features/robots/robotResources'
import '../features/supervisor/reportResources'
import '../features/admin/adminResources'

export default function* rootSaga() {
  yield all([fork(authSaga), fork(liveSaga), fork(resourceSaga), fork(commandSaga)])
}
