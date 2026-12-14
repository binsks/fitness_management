from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from .models import *

class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, validators=[validate_password])
    password2 = serializers.CharField(write_only=True)
    class Meta:
        model = User
        fields = ['username','email','first_name','last_name','password','password2']
    def validate(self, d):
        if d['password'] != d['password2']:
            raise serializers.ValidationError({'password':'Passwords do not match.'})
        return d
    def create(self, d):
        d.pop('password2'); p=d.pop('password')
        u=User.objects.create_user(password=p, **d)
        Profile.objects.create(user=u)
        return u

class ProfileSerializer(serializers.ModelSerializer):
    first_name = serializers.CharField(source='user.first_name', required=False, allow_blank=True, max_length=150)
    last_name = serializers.CharField(source='user.last_name', required=False, allow_blank=True, max_length=150)
    class Meta:
        model=Profile; fields='__all__'; read_only_fields=['user']

    def update(self, instance, validated_data):
        user_data = validated_data.pop('user', {})
        if user_data:
            for field, value in user_data.items():
                setattr(instance.user, field, value)
            instance.user.save(update_fields=list(user_data))
        return super().update(instance, validated_data)
class GoalSerializer(serializers.ModelSerializer):
    class Meta:
        model=Goal; fields='__all__'; read_only_fields=['user','created_at']
class ExerciseSerializer(serializers.ModelSerializer):
    class Meta:
        model=Exercise; fields='__all__'
class WorkoutExerciseSerializer(serializers.ModelSerializer):
    exercise_name=serializers.CharField(source='exercise.name',read_only=True)
    muscle_group=serializers.CharField(source='exercise.muscle_group',read_only=True)
    class Meta:
        model=WorkoutExercise; fields=['id','exercise','exercise_name','muscle_group','order','sets','reps','rest_seconds']
class WorkoutDaySerializer(serializers.ModelSerializer):
    exercises=WorkoutExerciseSerializer(many=True,read_only=True)
    class Meta:
        model=WorkoutDay; fields=['id','day_number','name','exercises']
class WorkoutSerializer(serializers.ModelSerializer):
    days=WorkoutDaySerializer(many=True,read_only=True)
    class Meta:
        model=WorkoutPlan; fields=['id','name','goal','days_per_week','session_minutes','source','created_at','days']
class HistorySerializer(serializers.ModelSerializer):
    set_results=serializers.ListField(child=serializers.DictField(),write_only=True,required=False)
    exercise_results=serializers.SerializerMethodField()
    class Meta:
        model=WorkoutHistory; fields=['id','user','workout_day','duration_minutes','completed','notes','completed_at','set_results','exercise_results']; read_only_fields=['user','completed_at','exercise_results']
    def validate(self, attrs):
        day=attrs.get('workout_day')
        request=self.context.get('request')
        if day and request and not WorkoutDay.objects.filter(pk=day.pk,plan__user=request.user).exists():
            raise serializers.ValidationError({'workout_day':'Choose a workout day from one of your plans.'})
        results=attrs.get('set_results',[])
        if day:
            allowed={e.id:e.sets for e in day.exercises.all()}
            seen=set()
            for result in results:
                exercise_id=result.get('workout_exercise')
                if isinstance(exercise_id,dict): exercise_id=exercise_id.get('id')
                try: exercise_id=int(exercise_id)
                except (TypeError,ValueError): raise serializers.ValidationError({'set_results':'Each result needs a valid workout_exercise id.'})
                if exercise_id not in allowed: raise serializers.ValidationError({'set_results':'Results must belong to this workout day.'})
                number=result.get('set_number')
                reps=result.get('reps')
                weight=result.get('weight_kg')
                if not isinstance(number,int) or number<1 or number>allowed[exercise_id]: raise serializers.ValidationError({'set_results':'Set number is outside the exercise set range.'})
                if (exercise_id,number) in seen: raise serializers.ValidationError({'set_results':'A set can only be logged once.'})
                seen.add((exercise_id,number))
                if not isinstance(reps,int) or reps<1: raise serializers.ValidationError({'set_results':'Reps must be a positive whole number.'})
                if weight is not None and (not isinstance(weight,(int,float)) or weight<0): raise serializers.ValidationError({'set_results':'Weight must be zero or greater.'})
        return attrs
    def create(self, validated_data):
        results=validated_data.pop('set_results',[])
        history=WorkoutHistory.objects.create(**validated_data)
        WorkoutSetResult.objects.bulk_create([
            WorkoutSetResult(workout_history=history,workout_exercise_id=(r['workout_exercise'].get('id') if isinstance(r['workout_exercise'],dict) else r['workout_exercise']),set_number=r['set_number'],reps=r['reps'],weight_kg=r.get('weight_kg'))
            for r in results
        ])
        return history
    def get_exercise_results(self,obj):
        grouped={}
        for result in obj.set_results.select_related('workout_exercise__exercise').all():
            exercise=result.workout_exercise
            row=grouped.setdefault(exercise.id,{'workout_exercise':exercise.id,'exercise_name':exercise.exercise.name,'sets':[]})
            row['sets'].append({'set_number':result.set_number,'reps':result.reps,'weight_kg':result.weight_kg})
        return list(grouped.values())
class ProgressSerializer(serializers.ModelSerializer):
    class Meta:
        model=Progress; fields='__all__'; read_only_fields=['user']
class ProductSerializer(serializers.ModelSerializer):
    category_name=serializers.CharField(source='category.name',read_only=True)
    class Meta:
        model=Product; fields='__all__'
class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model=Category; fields='__all__'
class CartItemSerializer(serializers.ModelSerializer):
    product=ProductSerializer(read_only=True)
    product_id=serializers.PrimaryKeyRelatedField(source='product',queryset=Product.objects.filter(is_active=True),write_only=True)
    subtotal=serializers.SerializerMethodField()
    class Meta:
        model=CartItem; fields=['id','product','product_id','quantity','subtotal']
    def get_subtotal(self,o): return o.product.price*o.quantity
class CartSerializer(serializers.ModelSerializer):
    items=CartItemSerializer(many=True,read_only=True)
    total=serializers.SerializerMethodField()
    class Meta:
        model=Cart; fields=['id','items','total','updated_at']
    def get_total(self,o): return sum(i.product.price*i.quantity for i in o.items.select_related('product'))
class OrderItemSerializer(serializers.ModelSerializer):
    class Meta:
        model=OrderItem; fields='__all__'
class OrderSerializer(serializers.ModelSerializer):
    items=OrderItemSerializer(many=True,read_only=True)
    class Meta:
        model=Order; fields=['id','status','total','shipping_address','billing_address','payment_method','created_at','items']
