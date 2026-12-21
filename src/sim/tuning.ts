import {clamp,round} from '../core/math'
import type {Model} from './vehicle'

export const systems=['engine','tyres','brakes'] as const
export type System=typeof systems[number]
export type Tuning=Record<System,number>
export const stock=():Tuning=>({engine:0,tyres:0,brakes:0})
export function readTuning(data:unknown):Tuning{
  const tune=stock()
  if(data&&typeof data==='object')for(const key of systems){
    const level=(data as Record<string,unknown>)[key]
    if(typeof level==='number'&&Number.isFinite(level))tune[key]=round(clamp(level,0,2))
  }
  return tune
}

export const powerFactor=[1,1.105,1.218]
export const topFactor=[1,1.033,1.069]
export const tyreFactor=[1,1.115,1.249]
export const rainPenalty=[.19,.141,.088]
export const stopping=[18,20.88,24.12]
export const packages:Record<System,{title:string,prices:[number,number],effect:string[]}>={
  engine:{title:'Engine',prices:[225,440],effect:['Stock power','+11% power, +3% speed limit','+22% power, +7% speed limit']},
  tyres:{title:'Sport tyres',prices:[160,325],effect:['Stock grip','+12% grip, less slip in rain','+25% grip, half the grip loss in rain']},
  brakes:{title:'Brakes',prices:[125,260],effect:['Factory brakes','+16% braking force','+34% braking force']},
}

/** Tuned cars never write to the shared specification used by traffic. */
export function tuneModel(factory:Model,tune:Tuning):Model{
  if(!tune.engine&&!tune.tyres)return factory
  return {...factory,
    power:factory.power*powerFactor[tune.engine],
    maxSpeed:factory.maxSpeed*topFactor[tune.engine],
    grip:factory.grip*tyreFactor[tune.tyres],
  }
}
