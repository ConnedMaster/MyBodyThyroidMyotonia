# MyBodyThyroidMyotonia

A personal tracker and clinical journal for recording thyroid and myotonia symptom episodes, environmental triggers, medications, and recovery arcs to share with physicians.

## Language

### Core Records

**Episode**:
A dated record of a thyroid or myotonia symptom occurrence, a carry-over progression, or an unafflicted recovery check-in on the **Timeline**.
_Avoid_: Event, incident, attack, log

**Draft**:
An **Episode** captured immediately with minimal input from a **Preset** while symptoms are active, awaiting optional detail enrichment later.
_Avoid_: Stub, incomplete event, quick log

**Journal Entry**:
A standalone dated free-form reflection or check-in on the **Timeline** that is not tied to a specific symptom **Episode**.
_Avoid_: Diary, note

**Timeline**:
The chronological stream of **Episodes** and **Journal Entries** showing how symptoms start, carry over, worsen, and recover over time.
_Avoid_: Feed, history list

**Body Profile**:
A persistent reference summary of a user's lifetime symptom baseline per **Body Region**, recording typical manifestation, onset or trigger pattern, and frequency.
_Avoid_: Medical history table, static profile

### Episode Attributes

**Body Region**:
A standardized anatomical area affected during an **Episode** (such as legs, hands, eyelids, throat, or whole body), optionally narrowed by side or sub-detail.
_Avoid_: Body part, area, zone

**Environment**:
The two-part physical setting of an **Episode** or **Recovery**, combining a general place (such as a classroom, vehicle, or home) with a specific exposure condition (such as seated directly in front of air conditioning, electric fan, or no air conditioning).
_Avoid_: Location, place, setting

**Trigger**:
A suspected preceding factor associated with an **Episode**, such as cold exposure, cold liquids, physical exertion, or carry-over from an earlier **Episode**.
_Avoid_: Cause, reason

**Dietary Factor**:
A food, drink, or nutrient attribute—either helpful (such as selenium-rich or potassium-rich intake) or aggravating (such as high carbohydrates, high sodium, or cold liquids)—recorded for its interaction with thyroid or myotonia symptoms.
_Avoid_: Diet, food log, meal entry

**Progression**:
The directional state of an **Episode** relative to prior entries (new onset, carry-over, worsened, improving, or unafflicted), tracked independently of severity degree so bidirectional swings remain clear.
_Avoid_: Trend, status flag

**Functional Impact**:
Observable physical limitations caused by an **Episode**, such as slowed walking, tripping frequency, inability to climb stairs without support, or difficulty gripping or swallowing.
_Avoid_: Activity, disability note

**Recovery**:
The degree and context of symptom improvement following an **Episode** (such as none, worsened, slight, major, or full recovery, along with the conditions under which recovery occurred).
_Avoid_: Outcome, resolution

### Medications & Quick Capture

**Preset**:
A customizable one-tap configuration that immediately stamps a **Draft** **Episode** with preselected defaults.
_Avoid_: Template, shortcut, quick button

**Regimen Medication**:
A scheduled recurring medication (such as daily thyroid or myotonia therapy) tracked for daily adherence independently of individual **Episodes**.
_Avoid_: Daily meds, baseline meds, routine pills

**Rescue Medication**:
An as-needed medication taken specifically in response to an **Episode**.
_Avoid_: Event meds, PRN

### Outputs

**Clinical Report**:
A date-bounded, physician-scannable report summarizing **Episodes**, **Regimen Medication** adherence, and optionally the **Body Profile** for medical appointments.
_Avoid_: Doctor export, PDF summary

**Backup**:
A complete, restorable archive of all local personal records for device safety and migration.
_Avoid_: JSON export, dump
