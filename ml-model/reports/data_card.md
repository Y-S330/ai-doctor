# Data card (curated)

- Source rows: 246,945 (57,298 exact duplicates in the source)
- Conditions kept: 154 source labels -> **144 conditions** after merging
- Unique rows after de-duplication: **98,945**
- Symptoms used: **245** (of 377)
- Avg symptoms per row: 5.63
- Rows per condition: min 154, median 737, max 2150
- Split (stratified, seed 42): train 69,261 / validation 14,842 / test 14,842

Data is generated (not real patient records), so results describe how well the model learns the
symptom-disease relationships in this dataset, not clinical accuracy.

## Conditions

| Condition | Rows |
|---|---|
| acne | 306 |
| acute bronchiolitis | 1204 |
| acute bronchitis | 1213 |
| acute pancreatitis | 1207 |
| allergic conjunctivitis | 1215 |
| alopecia | 173 |
| anemia | 687 |
| angina | 826 |
| ankylosing spondylitis | 479 |
| anxiety | 1198 |
| appendicitis | 808 |
| asthma | 814 |
| athlete's foot | 180 |
| bacterial skin infection | 834 |
| balanitis | 298 |
| bell palsy | 534 |
| benign positional vertigo (bppv) | 285 |
| benign prostatic hyperplasia (bph) | 1206 |
| blepharitis | 802 |
| breast infection (mastitis) | 309 |
| bursitis | 1208 |
| carpal tunnel syndrome | 819 |
| cataract | 484 |
| chalazion | 524 |
| cholecystitis | 1204 |
| chronic back pain | 805 |
| chronic constipation | 827 |
| chronic obstructive pulmonary disease (copd) | 812 |
| common cold | 813 |
| concussion | 1191 |
| conjunctivitis (pink eye) | 1292 |
| contact dermatitis | 823 |
| cornea infection | 816 |
| crohn disease | 273 |
| croup | 807 |
| dementia | 342 |
| dental caries | 1185 |
| depression | 830 |
| diabetic ketoacidosis | 526 |
| diaper rash | 809 |
| diverticulitis | 1214 |
| drug reaction | 811 |
| dry eye of unknown cause | 787 |
| ear wax impaction | 529 |
| eczema | 1207 |
| endometriosis | 267 |
| epididymitis | 320 |
| erectile dysfunction | 478 |
| esophagitis | 1215 |
| eustachian tube dysfunction (ear disorder) | 810 |
| fibromyalgia | 503 |
| flu | 521 |
| food allergy | 285 |
| fungal infection of the skin | 533 |
| gallstone | 812 |
| gastritis | 527 |
| gastroenteritis | 2150 |
| gastroesophageal reflux disease (gerd) | 302 |
| gastrointestinal hemorrhage | 1214 |
| glaucoma | 806 |
| gout | 1211 |
| gum disease | 803 |
| heart attack | 810 |
| heart failure | 813 |
| heavy periods | 832 |
| hemorrhoids | 818 |
| herniated disk | 828 |
| hiatal hernia | 815 |
| hypoglycemia | 1215 |
| impetigo | 523 |
| indigestion | 291 |
| ingrown toe nail | 469 |
| inguinal hernia | 373 |
| insect bite | 516 |
| intestinal obstruction | 288 |
| irregular periods | 815 |
| irritable bowel syndrome | 323 |
| kidney stone | 792 |
| labyrinthitis | 504 |
| laryngitis | 522 |
| lateral epicondylitis (tennis elbow) | 175 |
| macular degeneration | 817 |
| meniere disease | 160 |
| meningitis | 159 |
| migraine | 203 |
| mononucleosis | 159 |
| multiple sclerosis | 825 |
| muscle spasm | 522 |
| nail fungus | 309 |
| nasal polyp | 164 |
| obstructive sleep apnea (osa) | 1196 |
| oral thrush | 529 |
| osteoarthritis | 796 |
| otitis externa (swimmer's ear) | 808 |
| otitis media (middle ear infection) | 1760 |
| ovarian cyst | 293 |
| painful periods | 805 |
| panic disorder | 810 |
| parkinson disease | 315 |
| paronychia | 277 |
| pelvic inflammatory disease | 804 |
| peptic ulcer | 526 |
| peripheral neuropathy | 1215 |
| pneumonia | 1212 |
| post-traumatic stress disorder (ptsd) | 492 |
| prostatitis | 510 |
| psoriasis | 825 |
| pulmonary embolism | 791 |
| pyelonephritis | 803 |
| restless leg syndrome | 156 |
| retinal detachment | 154 |
| rheumatoid arthritis | 518 |
| rosacea | 521 |
| scalp ringworm | 1212 |
| sciatica | 521 |
| seasonal allergies (hay fever) | 816 |
| seborrheic dermatitis | 800 |
| sepsis | 824 |
| shingles (herpes zoster) | 244 |
| sinusitis | 1285 |
| skin cancer | 663 |
| spondylosis | 1216 |
| sprain or strain | 1212 |
| strep throat | 1210 |
| stroke | 478 |
| stye | 832 |
| sunburn | 293 |
| teething syndrome | 290 |
| temporomandibular joint disorder | 172 |
| tendinitis | 533 |
| tension headache | 158 |
| thrombophlebitis | 292 |
| tonsillitis | 286 |
| tooth abscess | 529 |
| transient ischemic attack | 525 |
| ulcerative colitis | 269 |
| urethritis | 299 |
| urinary tract infection | 2005 |
| uterine fibroids | 288 |
| vaginal yeast infection | 494 |
| vaginitis | 821 |
| venous insufficiency | 168 |
| viral exanthem | 492 |
| viral warts | 289 |