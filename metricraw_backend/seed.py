import os, sys; os.environ.setdefault('DJANGO_SETTINGS_MODULE','config.settings'); import django; django.setup()
from api.models import Exercise,Category,Product
ex=[
    # Bodyweight options keep beginner home plans varied across multiple days.
    ('Push Up','chest','bodyweight','beginner'),('Incline Push Up','chest','bodyweight','beginner'),
    ('Knee Push Up','chest','bodyweight','beginner'),('Diamond Push Up','triceps','bodyweight','beginner'),
    ('Pike Push Up','shoulders','bodyweight','beginner'),('Bench Dip','triceps','bodyweight','beginner'),
    ('Superman Hold','back','bodyweight','beginner'),('Reverse Snow Angel','back','bodyweight','beginner'),
    ('Bird Dog','back','bodyweight','beginner'),('Bodyweight Squat','quadriceps','bodyweight','beginner'),
    ('Reverse Lunge','quadriceps','bodyweight','beginner'),('Split Squat','quadriceps','bodyweight','beginner'),
    ('Wall Sit','quadriceps','bodyweight','beginner'),('Step Up','quadriceps','bodyweight','beginner'),
    ('Glute Bridge','glutes','bodyweight','beginner'),('Single Leg Glute Bridge','glutes','bodyweight','beginner'),
    ('Donkey Kick','glutes','bodyweight','beginner'),('Fire Hydrant','glutes','bodyweight','beginner'),
    ('Hamstring Walkout','hamstrings','bodyweight','beginner'),('Standing Calf Raise','calves','bodyweight','beginner'),
    ('Single Leg Calf Raise','calves','bodyweight','beginner'),('Plank','core','bodyweight','beginner'),
    ('Side Plank','core','bodyweight','beginner'),('Dead Bug','core','bodyweight','beginner'),
    ('Bicycle Crunch','core','bodyweight','beginner'),('Reverse Crunch','core','bodyweight','beginner'),
    ('Leg Raise','core','bodyweight','beginner'),('Mountain Climber','core','bodyweight','beginner'),
    ('Hollow Body Hold','core','bodyweight','beginner'),('Jumping Jack','full body','bodyweight','beginner'),
    ('Burpee','full body','bodyweight','beginner'),
    # Gym and dumbbell movements add more choices for equipped profiles.
    ('Dumbbell Bench Press','chest','dumbbell','beginner'),('Dumbbell Chest Fly','chest','dumbbell','beginner'),
    ('Dumbbell Row','back','dumbbell','beginner'),('Lat Pulldown','back','machine','beginner'),
    ('Seated Cable Row','back','cable','beginner'),('Shoulder Press','shoulders','dumbbell','beginner'),
    ('Dumbbell Lateral Raise','shoulders','dumbbell','beginner'),('Biceps Curl','biceps','dumbbell','beginner'),
    ('Hammer Curl','biceps','dumbbell','beginner'),('Triceps Extension','triceps','dumbbell','beginner'),
    ('Cable Triceps Pushdown','triceps','cable','beginner'),('Goblet Squat','quadriceps','dumbbell','beginner'),
    ('Leg Press','quadriceps','machine','beginner'),('Romanian Deadlift','hamstrings','barbell','intermediate'),
    ('Dumbbell Romanian Deadlift','hamstrings','dumbbell','beginner'),('Leg Curl','hamstrings','machine','beginner'),
    ('Barbell Hip Thrust','glutes','barbell','intermediate'),('Machine Calf Raise','calves','machine','beginner'),
    # Intermediate choices give experienced profiles useful split-specific options too.
    ('Pull Up','back','bodyweight','intermediate'),('Chin Up','back','bodyweight','intermediate'),
    ('Inverted Row','back','bodyweight','intermediate'),('Archer Push Up','chest','bodyweight','intermediate'),
    ('Handstand Push Up','shoulders','bodyweight','intermediate'),('Pistol Squat','quadriceps','bodyweight','intermediate'),
    ('Jump Squat','quadriceps','bodyweight','intermediate'),('Nordic Hamstring Curl','hamstrings','bodyweight','intermediate'),
    ('Single Leg Hip Thrust','glutes','bodyweight','intermediate'),('V Up','core','bodyweight','intermediate'),
    ('Barbell Bench Press','chest','barbell','intermediate'),('Barbell Row','back','barbell','intermediate'),
    ('Barbell Squat','quadriceps','barbell','intermediate'),('Conventional Deadlift','hamstrings','barbell','intermediate'),
    ('Barbell Shoulder Press','shoulders','barbell','intermediate'),('Cable Face Pull','shoulders','cable','intermediate'),
    ('Preacher Curl','biceps','machine','intermediate'),('Skull Crusher','triceps','barbell','intermediate'),
]
for n,m,e,d in ex: Exercise.objects.get_or_create(name=n,defaults={'muscle_group':m,'equipment':e,'difficulty':d,'instructions':f'Perform {n} with controlled technique.'})
if '--exercises-only' not in sys.argv:
    for n in ['Gym Equipment','Accessories','Fitness Wear','Recovery']: Category.objects.get_or_create(name=n)
    a=Category.objects.get(name='Accessories'); g=Category.objects.get(name='Gym Equipment')
    for n,desc,price,stock,c in [('Resistance Band','Medium resistance band',599,50,a),('Yoga Mat','Non-slip exercise mat',899,30,a),('Adjustable Dumbbell','Adjustable home dumbbell',3999,20,g),('Skipping Rope','Cardio skipping rope',299,80,a)]: Product.objects.get_or_create(name=n,defaults={'description':desc,'price':price,'stock':stock,'category':c})
print('Exercise catalog created.' if '--exercises-only' in sys.argv else 'Seed data created.')
