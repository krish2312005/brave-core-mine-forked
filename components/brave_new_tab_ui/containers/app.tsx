// Copyright (c) 2019 The Brave Authors. All rights reserved.
// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this file,
// You can obtain one at https://mozilla.org/MPL/2.0/.

import * as React from 'react'
import { Dispatch } from 'redux'
import { connect } from 'react-redux'

// Components
import NewTabPage from './newTab'
import SiteMarkerPage from '../site_marker_page'

// Utils
import * as PreferencesAPI from '../api/preferences'
import getNTPBrowserAPI from '../api/background'
import { getActionsForDispatch } from '../api/getActions'

// Types
import { NewTabActions } from '../constants/new_tab_types'
import { ApplicationState } from '../reducers'
import { BraveNewsState } from '../reducers/today'
import { BraveVPNState } from '../reducers/brave_vpn'

interface Props {
  actions: NewTabActions
  newTabData: NewTab.State
  gridSitesData: NewTab.GridSitesState
  braveNewsData: BraveNewsState,
  braveVPNData: BraveVPNState
}

function DefaultPage (props: Props) {
  const { newTabData, braveNewsData, braveVPNData, gridSitesData, actions } = props
  const [siteMarkerMode, setSiteMarkerMode] = React.useState(() => {
    try {
      return !props.newTabData.isIncognito &&
        window.localStorage.getItem('brave-site-marker.mode.v1') === '1'
    } catch {
      return false
    }
  })

  React.useEffect(() => {
    if (newTabData.isIncognito) return
    try {
      window.localStorage.setItem('brave-site-marker.mode.v1', siteMarkerMode ? '1' : '0')
    } catch {
      // Private profiles may disable persistent storage.
    }
  }, [siteMarkerMode, newTabData.isIncognito])

  if (siteMarkerMode && !newTabData.isIncognito) {
    return <SiteMarkerPage onExit={() => setSiteMarkerMode(false)} />
  }

  // don't render if user prefers an empty page
  if (props.newTabData.showEmptyPage && !props.newTabData.isIncognito) {
    return (
      <button
        style={{
          position: 'fixed',
          top: 14,
          left: 16,
          zIndex: 900,
          height: 36,
          padding: '0 13px',
          border: '1px solid #40594a',
          borderRadius: 9,
          background: '#18251d',
          color: '#e5f1e8',
          fontSize: 12,
          fontWeight: 600,
          cursor: 'pointer'
        }}
        onClick={() => setSiteMarkerMode(true)}
      >
        Open Site Marker
      </button>
    )
  }

  return (
    <>
      <button
        style={{
          position: 'fixed',
          top: 14,
          left: 16,
          zIndex: 900,
          height: 36,
          padding: '0 13px',
          border: '1px solid #40594a',
          borderRadius: 9,
          background: '#18251d',
          color: '#e5f1e8',
          fontSize: 12,
          fontWeight: 600,
          cursor: 'pointer'
        }}
        onClick={() => setSiteMarkerMode(true)}
      >
        Open Site Marker
      </button>
      <NewTabPage
      newTabData={newTabData}
      todayData={braveNewsData}
      braveVPNData={braveVPNData}
      gridSitesData={gridSitesData}
      actions={actions}
      saveShowBackgroundImage={PreferencesAPI.saveShowBackgroundImage}
      saveShowRewards={PreferencesAPI.saveShowRewards}
      saveShowBraveTalk={PreferencesAPI.saveShowBraveTalk}
      saveBrandedWallpaperOptIn={PreferencesAPI.saveBrandedWallpaperOptIn}
      saveSetAllStackWidgets={PreferencesAPI.saveSetAllStackWidgets}
      chooseNewCustomBackgroundImage={() => getNTPBrowserAPI().pageHandler.chooseLocalCustomBackground() }
      setCustomImageBackground={background => getNTPBrowserAPI().pageHandler.useCustomImageBackground(background) }
      removeCustomImageBackground={background => getNTPBrowserAPI().pageHandler.removeCustomImageBackground(background) }
      setBraveBackground={selectedBackground => getNTPBrowserAPI().pageHandler.useBraveBackground(selectedBackground)}
      setColorBackground={(color, useRandomColor) => getNTPBrowserAPI().pageHandler.useColorBackground(color, useRandomColor) }
      />
    </>
  )
}

const mapStateToProps = (state: ApplicationState): Partial<Props> => ({
  newTabData: state.newTabData,
  gridSitesData: state.gridSitesData,
  braveNewsData: state.today,
  braveVPNData: state.braveVPN,
})

const mapDispatchToProps = (dispatch: Dispatch): Partial<Props> => {
  return {
    actions: getActionsForDispatch(dispatch)
  }
}

export default connect(
  mapStateToProps,
  mapDispatchToProps
)(DefaultPage)
