import React from 'react';
import {helpers} from '../../common';
import {SafeHtml} from '../components';
import {WorkspaceHeader} from '../components/ManagementWorkspace';
import {setTitle} from '../util';
const Message=({message})=>{setTitle(message?'Message — '+message.from:'Message');return <div className="rb-management"><WorkspaceHeader kicker="CLUB · COMMUNICATIONS" title={message?(message.subject||message.from):'Message not found'} description={message?message.from+' · Season '+message.year:'The selected message is no longer available.'} actions={<a className="btn btn-default" href={helpers.leagueUrl(['inbox'])}>Back to inbox</a>}/>{message?<section className="rb-panel rb-message-reader"><SafeHtml dirty={message.text}/></section>:null}</div>;};export default Message;
